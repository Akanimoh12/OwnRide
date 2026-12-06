"use client";

import { useState } from "react";
import { Bot, Fuel, Send, Wallet } from "lucide-react";
import { Logo } from "@/components/Logo";
import { ConnectButton } from "@/components/ConnectButton";
import { VehicleArt } from "@/components/VehicleArt";
import { Button, Progress, StatusPill } from "@/components/ui";
import { errText, useAgreements, useGasless, useNow } from "@/hooks/useOwnRide";
import { artKind, health, lockAt, paymentsLeft, share } from "@/lib/agreement";
import { explorerTx } from "@/lib/chain";
import { countdown, date, money, short } from "@/lib/format";

const T = {
  en: { hi: "Hi there", own: "of this vehicle is yours", left: "payments until the title is yours", deposit: "Pay deposit", pay: "Pay instalment", noGas: "One tap. No gas needed.", fares: "Load fares for one payment", ask: "Ask for more time…", none: "No agreements for this wallet yet.", connect: "Connect the driver wallet to see your vehicle.", locks: "Locks in" },
  pg: { hi: "How far", own: "of this motor na your own", left: "more payment before the paper be your own", deposit: "Pay deposit", pay: "Pay this one", noGas: "One tap. You no need gas.", fares: "Put fare money for one payment", ask: "Ask for small time…", none: "No agreement for this wallet yet.", connect: "Connect the driver wallet make you see your motor.", locks: "E go lock in" },
};

export default function Driver() {
  const [lang, setLang] = useState<"en" | "pg">("en");
  const t = T[lang];
  const { address, agreements } = useAgreements("driver");
  const [sel, setSel] = useState(0);
  const row = agreements[Math.min(sel, Math.max(0, agreements.length - 1))];
  const { run } = useGasless();
  const now = useNow();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; hash?: string }>();
  const [chat, setChat] = useState<{ me: boolean; text: string }[]>([]);
  const [draft, setDraft] = useState("");

  async function gasless(kind: "pay" | "fares", amount: bigint) {
    if (!row) return;
    setBusy(true); setNote(undefined);
    try { const r = await run(kind, row.id, amount); setNote({ text: kind === "fares" ? "Fares loaded." : "Payment confirmed. Your share went up.", hash: r.hash }); }
    catch (e) { setNote({ text: errText(e) }); }
    finally { setBusy(false); }
  }

  async function ask() {
    if (!row || !draft.trim()) return;
    const message = draft.trim();
    setChat((c) => [...c, { me: true, text: message }]); setDraft("");
    const r = await fetch("/api/assistant", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: String(row.id), message, lang }) }).then((x) => x.json()).catch(() => ({ reply: "Assistant is offline." }));
    setChat((c) => [...c, { me: false, text: r.reply ?? r.error }]);
  }

  const a = row?.a;
  const h = a ? health(a, now) : undefined;
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col gap-4 px-5 py-6">
      <div className="flex items-center justify-between"><Logo /><ConnectButton /></div>
      <div className="flex items-center justify-between">
        <div className="display text-3xl font-black">{t.hi}{address ? `, ${short(address)}` : ""}</div>
        <div role="group" aria-label="Language" className="flex rounded-full border border-line bg-card p-1">
          {(["en", "pg"] as const).map((l) => (
            <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l} className={`min-h-9 rounded-full px-3 text-sm font-semibold ${lang === l ? "bg-ink text-ground" : ""}`}>{l === "en" ? "EN" : "Pidgin"}</button>
          ))}
        </div>
      </div>

      {!address ? <p className="rounded-3xl bg-card p-6 text-lg text-muted">{t.connect}</p>
        : !a ? <p className="rounded-3xl bg-card p-6 text-lg text-muted">{t.none}</p> : (
          <>
            {agreements.length > 1 && (
              <select aria-label="Agreement" value={sel} onChange={(e) => setSel(Number(e.target.value))} className="min-h-12 rounded-xl border border-line bg-card px-3">
                {agreements.map((r, n) => <option key={String(r.id)} value={n}>#{String(r.id)} · {r.a.model}</option>)}
              </select>
            )}
            <section className="flex flex-col gap-3 rounded-[26px] bg-card p-5">
              <div className="rounded-2xl bg-ground px-6 py-1"><VehicleArt kind={artKind(a.kind)} spin={h === "paid"} /></div>
              <div className="text-sm text-muted">{a.model} · Agreement #{String(row.id)}</div>
              <div className="flex items-baseline gap-2"><span className="display text-5xl font-black leading-none">{share(a).toFixed(1)}%</span><span className="text-muted">{t.own}</span></div>
              <Progress value={share(a)} />
              <div className="text-sm text-muted">{paymentsLeft(a)} {t.left}</div>
            </section>
            <div className="flex items-center justify-between rounded-2xl bg-card px-4 py-3">
              {h && <StatusPill health={h} />}
              {a.status === 1 && <span className="text-sm text-muted">{now > lockAt(a) ? "" : `${t.locks} ${countdown(lockAt(a), now)}`} · {date(a.paidUntil)}</span>}
            </div>
            {a.status <= 1 && (
              <button type="button" disabled={busy} onClick={() => gasless("pay", a.status === 0 ? a.terms.deposit : a.terms.instalment)}
                className="flex items-center justify-between rounded-[20px] bg-ink px-5 py-4 text-left text-ground disabled:opacity-60">
                <span><span className="block text-lg font-bold">{busy ? "Confirm in wallet…" : a.status === 0 ? t.deposit : t.pay}</span><span className="block text-sm text-dim">{t.noGas}</span></span>
                <span className="display flex items-center gap-2 text-xl font-black text-accent"><Wallet size={20} aria-hidden />{money(a.status === 0 ? a.terms.deposit : a.terms.instalment)}</span>
              </button>
            )}
            {a.status === 1 && <Button variant="ghost" disabled={busy} onClick={() => gasless("fares", a.terms.instalment)}><Fuel size={18} aria-hidden /> {t.fares}</Button>}
            {note && <p role="status" className="rounded-2xl bg-accent px-4 py-3 font-semibold">{note.text} {note.hash && explorerTx(note.hash) && <a className="underline" href={explorerTx(note.hash)} target="_blank" rel="noreferrer">View</a>}</p>}
            {a.status === 1 && (
              <section aria-label="Assistant" className="flex flex-col gap-3 rounded-[20px] bg-card p-4">
                <div className="flex items-center gap-2 font-semibold"><Bot size={18} aria-hidden /> Assistant</div>
                {chat.map((m, n) => <p key={n} className={`max-w-[85%] rounded-2xl px-3 py-2 text-[15px] ${m.me ? "self-end bg-ink text-ground" : "bg-ground"}`}>{m.text}</p>)}
                <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); ask(); }}>
                  <input aria-label="Message" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t.ask} className="min-h-11 flex-1 rounded-xl border border-line px-3" />
                  <button type="submit" aria-label="Send" className="flex h-11 w-11 items-center justify-center rounded-xl bg-ink text-ground"><Send size={18} aria-hidden /></button>
                </form>
              </section>
            )}
          </>
        )}
    </div>
  );
}

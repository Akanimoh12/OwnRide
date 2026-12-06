"use client";

import Link from "next/link";
import { use, useState } from "react";
import { ArrowLeft, Lock, LockOpen, ShieldAlert, ShieldCheck, ShieldX, Zap } from "lucide-react";
import { zeroAddress } from "viem";
import { useAgreement, useNow } from "@/hooks/useOwnRide";
import { health, lockAt, share } from "@/lib/agreement";
import { explorerTx } from "@/lib/chain";
import { countdown, date, money, short } from "@/lib/format";

type Attempt = { label: string; blocked: boolean; reason: string };

export default function Device({ params }: { params: Promise<{ id: string }> }) {
  const id = use(params).id;
  const { agreement: a, refetch } = useAgreement(BigInt(id || 0));
  const now = useNow();
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<{ text: string; hash?: string }>();
  const [attack, setAttack] = useState<Attempt[]>();

  async function call(action: "pay" | "attack") {
    setBusy(true); setOut(undefined); setAttack(undefined);
    const r = await fetch("/api/tracker", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, action }) }).then((x) => x.json()).catch((e) => ({ error: String(e) }));
    if (action === "attack") setAttack(r.results);
    else setOut(r.error ? { text: r.error } : { text: "Instalment paid from fares.", hash: r.hash });
    setBusy(false); refetch();
  }

  const h = a && a.owner !== zeroAddress ? health(a, now) : undefined;
  const unlocked = h === "paid" || h === "grace" || h === "owned";
  return (
    <div className="min-h-screen bg-[#0B0B0B] text-ground">
      <div className="mx-auto flex max-w-md flex-col gap-4 px-5 py-6">
        <div className="flex items-center justify-between text-sm">
          <Link href={`/app/agreements/${id}`} className="flex items-center gap-1 font-semibold"><ArrowLeft size={16} aria-hidden /> Agreement #{id}</Link>
          <span className="text-dim">Tracker {a ? short(a.tracker) : ""}</span>
        </div>
        {!h ? <p className="rounded-3xl border border-[#2A2926] p-6 text-dim">Loading tracker…</p> : (
          <>
            <section aria-live="polite" className={`flex flex-col items-center gap-3 rounded-[28px] px-5 py-9 text-ink transition-colors duration-500 ${unlocked ? "bg-[#4ADE80]" : "bg-[#FF8A80]"}`}>
              {unlocked ? <LockOpen size={64} aria-hidden /> : <Lock size={64} aria-hidden />}
              <div className="display text-5xl font-black">{unlocked ? "UNLOCKED" : h === "pending" ? "WAITING" : "LOCKED"}</div>
              <div className="text-center text-[15px]">{h === "owned" ? "Fully paid. This vehicle belongs to the driver." : unlocked ? (h === "grace" ? `In grace. Locks in ${countdown(lockAt(a!), now)}.` : "Engine enabled. Paid up for this period.") : h === "pending" ? "Waiting for the deposit." : "Grace is over. Engine stays off until the next payment."}</div>
            </section>
            <div className="grid grid-cols-2 gap-2.5 text-sm">
              {[["Paid until", a!.status === 1 ? date(a!.paidUntil) : "—"], ["Fares wallet", `${money(a!.fares)} tUSD8`], ["Next period", a!.status === 1 ? countdown(Number(a!.start) + Number(a!.nextTrackerSlot) * a!.terms.period, now) : "—"], ["Key can pay", `Agreement #${id} only`]].map(([k, v]) => (
                <div key={k} className="rounded-2xl border border-[#2A2926] p-3"><div className="text-dim">{k}</div><div className="mt-1 font-semibold">{v}</div></div>
              ))}
            </div>
            <div className="rounded-2xl border border-[#2A2926] p-4">
              <div className="mb-2 flex items-baseline justify-between"><span className="text-sm text-dim">Driver owns</span><span className="display text-3xl font-black">{share(a!).toFixed(0)}%</span></div>
              <div className="h-2.5 overflow-hidden rounded-full bg-[#2A2926]"><div className="h-full rounded-full bg-accent transition-[width] duration-700" style={{ width: `${share(a!)}%` }} /></div>
            </div>
            <button type="button" disabled={busy || a!.status !== 1} onClick={() => call("pay")} className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-ground font-semibold text-ink disabled:opacity-50"><Zap size={18} aria-hidden /> Pay instalment from fares</button>
            <button type="button" disabled={busy} onClick={() => call("attack")} className="flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-dashed border-[#8E8A82] font-semibold"><ShieldAlert size={18} aria-hidden /> Use this key to steal money</button>
            {out && <p role="status" className="rounded-2xl border border-[#2A2926] p-3 text-sm">{out.text} {out.hash && explorerTx(out.hash) && <a className="underline" href={explorerTx(out.hash)} target="_blank" rel="noreferrer">View tx</a>}</p>}
            {attack && (
              <div role="status" className="flex flex-col gap-2 rounded-2xl border border-[#8E1F17] bg-[#2A1412] p-4 text-sm">
                <div className="font-bold text-[#FFB4AB]">{attack.every((x) => x.blocked) ? "Every attempt reverted on-chain" : "Warning: an attempt went through"}</div>
                {attack.map((x) => (
                  <div key={x.label} className="flex items-start gap-2">
                    {x.blocked ? <ShieldCheck size={16} className="mt-0.5 shrink-0 text-[#4ADE80]" aria-hidden /> : <ShieldX size={16} className="mt-0.5 shrink-0 text-[#FF8A80]" aria-hidden />}
                    <span>{x.label}: <span className="font-mono text-dim">{x.blocked ? x.reason : "went through. This key holds funds; use a fresh key with no balance."}</span></span>
                  </div>
                ))}
              </div>
            )}
            <p className="text-xs leading-relaxed text-dim">This screen stands in for the vehicle&apos;s tracker and immobiliser. It reads the agreement on-chain every few seconds. The tracker key signs; a relayer submits, so the device holds no gas and no money.</p>
          </>
        )}
      </div>
    </div>
  );
}

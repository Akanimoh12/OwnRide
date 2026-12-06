"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { decodeEventLog, isAddress, keccak256, toBytes, zeroAddress, zeroHash, type Address } from "viem";
import { ArrowRight, Clock } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { VehicleArt } from "@/components/VehicleArt";
import { Button, Card, Field, inputCls } from "@/components/ui";
import { errText, useOwnRideWrite, useServerConfig } from "@/hooks/useOwnRide";
import { ownRideAbi } from "@/lib/abi";
import { fromUsd } from "@/lib/format";
import { DEMO_TIMING, TEMPLATES, type Template } from "@/lib/templates";

export default function NewAgreement() {
  const router = useRouter();
  const cfg = useServerConfig();
  const { write, isPending } = useOwnRideWrite();
  const [t, setT] = useState<Template>(TEMPLATES[2]);
  const [demo, setDemo] = useState(true);
  const [f, setF] = useState({ model: t.model, plate: "", vin: "", driver: "", tracker: "", agentId: "0", arbiter: "", assistant: "", price: t.price, deposit: t.deposit, instalment: t.instalment, maxExt: 2 });
  const [err, setErr] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((p) => ({ ...p, [k]: e.target.value }));

  useEffect(() => { if (cfg) setF((p) => ({ ...p, tracker: p.tracker || cfg.tracker || "", assistant: p.assistant || cfg.assistant || "" })); }, [cfg]);
  const pick = (n: Template) => { setT(n); setF((p) => ({ ...p, model: n.model, price: n.price, deposit: n.deposit, instalment: n.instalment })); };

  const timing = demo ? DEMO_TIMING : { period: t.period, grace: t.grace, extension: 86400 };
  const payments = Math.max(0, Math.ceil((Number(f.price) - Number(f.deposit)) / Math.max(1, Number(f.instalment))));
  const cadence = timing.period >= 7 * 86400 ? "Paid weekly" : timing.period >= 86400 ? "Paid daily" : "Every 2 minutes (demo timing)";
  const addr = (v: string) => (isAddress(v) ? (v as Address) : zeroAddress);
  const valid = useMemo(() => isAddress(f.driver) && Number(f.price) > Number(f.deposit) && Number(f.instalment) > 0, [f]);

  async function submit() {
    setErr("");
    try {
      const { receipt } = await write("createAgreement", [{
        driver: f.driver as Address, tracker: addr(f.tracker), trackerAgentId: BigInt(f.agentId || 0),
        arbiter: addr(f.arbiter), assistant: addr(f.assistant), kind: t.code, model: f.model, plate: f.plate,
        vinHash: f.vin ? keccak256(toBytes(f.vin.trim().toUpperCase())) : zeroHash,
        terms: { price: fromUsd(f.price), deposit: fromUsd(f.deposit), instalment: fromUsd(f.instalment), period: timing.period, grace: timing.grace, extension: timing.extension, maxExtensions: Number(f.maxExt) },
      }]);
      const ev = receipt.logs.map((l) => { try { return decodeEventLog({ abi: ownRideAbi, ...l }); } catch { return null; } }).find((e) => e?.eventName === "AgreementCreated");
      router.push(`/app/agreements/${(ev?.args as { id: bigint } | undefined)?.id ?? ""}`);
    } catch (e) { setErr(errText(e)); }
  }

  return (
    <AppShell title="New agreement" sub="Pick the vehicle. Set the terms. Mint the title.">
      <div className="mb-6 grid gap-4 md:grid-cols-3">
        {TEMPLATES.map((n) => (
          <button key={n.kind} type="button" onClick={() => pick(n)} aria-pressed={n.kind === t.kind}
            className={`rounded-[28px] bg-card p-4 text-left transition ${n.kind === t.kind ? "outline-4 outline-accent ring-2 ring-ink" : "hover:-translate-y-0.5"}`}>
            <div className="rounded-[20px] bg-ground p-2"><VehicleArt kind={n.kind} spin={n.kind === t.kind} /></div>
            <div className="mt-3 flex items-baseline justify-between"><span className="display text-3xl font-black">{n.label}</span><span className="text-sm text-muted">{n.term}</span></div>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-5">
          <Card>
            <h2 className="mb-4 text-2xl font-black">Vehicle and people</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Make and model"><input className={inputCls} value={f.model} onChange={set("model")} /></Field>
              <Field label="Plate number"><input className={inputCls} value={f.plate} onChange={set("plate")} placeholder="RSH 482 KA" /></Field>
              <Field label="Chassis / VIN" hint="Stored only as a hash"><input className={inputCls} value={f.vin} onChange={set("vin")} /></Field>
              <Field label="Driver wallet"><input className={inputCls} value={f.driver} onChange={set("driver")} placeholder="0x…" /></Field>
              <Field label="Tracker key" hint="Defaults to the demo tracker device"><input className={inputCls} value={f.tracker} onChange={set("tracker")} /></Field>
              <Field label="Tracker ERC-8004 agent id" hint="0 if not registered"><input className={inputCls} value={f.agentId} onChange={set("agentId")} inputMode="numeric" /></Field>
              <Field label="Arbiter wallet" hint="Co-signs repossession after a third is paid"><input className={inputCls} value={f.arbiter} onChange={set("arbiter")} placeholder="0x…" /></Field>
              <Field label="Assistant key" hint="May grant extensions within your limit"><input className={inputCls} value={f.assistant} onChange={set("assistant")} /></Field>
            </div>
          </Card>
          <Card>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-black">Terms</h2>
              <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-ground px-4 text-sm font-semibold">
                <input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} className="h-4 w-4 accent-[#111]" />
                <Clock size={16} aria-hidden /> Demo timing (2-minute periods)
              </label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Price (tUSD8)"><input className={inputCls} type="number" min={0} value={f.price} onChange={set("price")} /></Field>
              <Field label="Deposit (tUSD8)"><input className={inputCls} type="number" min={0} value={f.deposit} onChange={set("deposit")} /></Field>
              <Field label="Instalment (tUSD8)"><input className={inputCls} type="number" min={0} value={f.instalment} onChange={set("instalment")} /></Field>
              <Field label="Extensions per month"><input className={inputCls} type="number" min={0} max={10} value={f.maxExt} onChange={set("maxExt")} /></Field>
            </div>
          </Card>
        </div>

        <aside className="flex min-w-0 flex-[1_1_340px] flex-col gap-4 rounded-[28px] bg-ink p-7 text-ground">
          <span className="text-sm text-dim">Summary</span>
          <span className="display text-4xl font-black leading-tight">{payments} payments</span>
          <span className="-mt-3 text-dim">{cadence}</span>
          {[["Protection starts at", `${Math.round(Number(f.price) / 3)} tUSD8 paid`], ["Tracker can pay", `${f.instalment} tUSD8 per period`], ["Locks after", demo ? "1 minute of grace" : `${t.grace / 86400} days of grace`]].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 border-t border-[#34322E] pt-3"><span className="text-dim">{k}</span><span className="font-semibold">{v}</span></div>
          ))}
          <Button variant="accent" className="mt-2 min-h-14" disabled={!valid || isPending} onClick={submit}>
            {isPending ? "Confirm in wallet…" : <>Create and mint title <ArrowRight size={18} aria-hidden /></>}
          </Button>
          {err && <p role="alert" className="text-sm text-[#FFB4AB]">{err}</p>}
          <p className="text-xs text-dim">Terms are fixed once the agreement starts.</p>
        </aside>
      </div>
    </AppShell>
  );
}

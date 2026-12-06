"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { usePublicClient } from "wagmi";
import { ArrowLeft, ExternalLink, Radio, ShieldCheck, Timer, UserRound } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { VehicleArt } from "@/components/VehicleArt";
import { Button, Card, LinkButton, Progress, StatusPill } from "@/components/ui";
import { errText, useAgreement, useNow, useOwnRideWrite } from "@/hooks/useOwnRide";
import { useAccount } from "wagmi";
import { ownRideAbi } from "@/lib/abi";
import { artKind, health, KINDS, lockAt, paymentsLeft, share } from "@/lib/agreement";
import { explorerTx } from "@/lib/chain";
import { DEPLOY_BLOCK, OWNRIDE } from "@/lib/config";
import { countdown, date, money, short } from "@/lib/format";
import { zeroAddress } from "viem";

type Row = { hash: `0x${string}`; amount: bigint; total: bigint; byTracker: boolean; block: bigint };

/** Paid events, read in 1,000-block chunks (the Aevum RPC rejects larger eth_getLogs ranges). */
function useHistory(id: bigint) {
  const client = usePublicClient();
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => {
    let stop = false;
    async function load() {
      if (!client) return;
      const latest = await client.getBlockNumber();
      const from = latest > DEPLOY_BLOCK + 20_000n ? latest - 20_000n : DEPLOY_BLOCK;
      const out: Row[] = [];
      for (let b = from; b <= latest; b += 1000n) {
        const logs = await client.getContractEvents({ address: OWNRIDE, abi: ownRideAbi, eventName: "Paid", args: { id }, fromBlock: b, toBlock: b + 999n > latest ? latest : b + 999n });
        for (const l of logs) {
          const a = l.args as { amount: bigint; totalPaid: bigint; byTracker: boolean };
          out.push({ hash: l.transactionHash, amount: a.amount, total: a.totalPaid, byTracker: a.byTracker, block: l.blockNumber });
        }
      }
      if (!stop) setRows(out.reverse());
    }
    load().catch(() => {});
    const t = setInterval(() => load().catch(() => {}), 8000);
    return () => { stop = true; clearInterval(t); };
  }, [client, id]);
  return rows;
}

export default function AgreementPage({ params }: { params: Promise<{ id: string }> }) {
  const id = BigInt(use(params).id || 0);
  const { agreement: a, refetch } = useAgreement(id);
  const { address } = useAccount();
  const { write, isPending } = useOwnRideWrite();
  const rows = useHistory(id);
  const now = useNow();
  const [msg, setMsg] = useState("");

  if (!a || a.owner === zeroAddress) return <AppShell title={`Agreement #${id}`}><Card>Loading agreement…</Card></AppShell>;

  const h = health(a, now);
  const isOwner = address?.toLowerCase() === a.owner.toLowerCase();
  const isArbiter = address?.toLowerCase() === a.arbiter.toLowerCase();
  const protectedNow = a.paid * 3n >= a.terms.price;
  const overdue = a.status === 1 && now > lockAt(a);
  const repoReason = a.status !== 1 ? "Agreement is not active." : !overdue ? "The driver is paid up or still inside grace." : protectedNow && !a.arbiterApproved ? "More than a third is paid, so the arbiter must approve first." : "";

  const act = async (fn: string, args: readonly unknown[], ok: string) => {
    setMsg("");
    try { await write(fn, args); setMsg(ok); refetch(); } catch (e) { setMsg(errText(e)); }
  };

  return (
    <AppShell title={a.model} sub={`Agreement #${id} · ${KINDS[a.kind]} · ${a.plate || "No plate"}`}
      actions={<><LinkButton href="/app" variant="ghost"><ArrowLeft size={18} aria-hidden /> Fleet</LinkButton><LinkButton href={`/device/${id}`} variant="ghost"><Radio size={18} aria-hidden /> Tracker</LinkButton></>}>
      <Card className="mb-5 flex flex-wrap items-center gap-8 !p-7">
        <div className="flex-[1_1_360px] rounded-3xl bg-ground p-4"><VehicleArt kind={artKind(a.kind)} spin={h === "paid"} /></div>
        <div className="flex min-w-0 flex-[1_1_480px] flex-col gap-5">
          <div className="flex flex-wrap gap-2"><StatusPill health={h} />{protectedNow && a.status === 1 && <span className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3 py-1.5 text-sm font-semibold text-ground"><ShieldCheck size={15} aria-hidden /> Protected</span>}</div>
          <div>
            <div className="mb-2.5 flex items-baseline justify-between"><span className="display text-5xl font-black">{share(a).toFixed(1)}% <span className="text-lg font-semibold text-muted">owned by driver</span></span><span className="text-muted">{paymentsLeft(a)} payments left</span></div>
            <Progress value={share(a)} marker={33.3} />
            <div className="mt-2 flex justify-between text-sm text-muted"><span className="ml-[30%]">A third paid: protection starts</span><span>Title transfers</span></div>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[["Price", money(a.terms.price)], ["Paid", money(a.paid)], ["Remaining", money(a.terms.price - a.paid)], ["Instalment", money(a.terms.instalment)]].map(([k, v]) => (
              <div key={k} className="rounded-2xl border border-line px-4 py-3"><div className="text-sm text-muted">{k}</div><div className="font-bold">{v} tUSD8</div></div>
            ))}
          </div>
        </div>
      </Card>

      <div className="flex flex-wrap items-start gap-5">
        <Card className="min-w-0 flex-[999_1_560px]">
          <h2 className="mb-3 text-2xl font-black">Payment history</h2>
          {rows.length === 0 ? <p className="text-muted">No payments yet.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-[15px]">
                <thead><tr className="text-left text-sm text-muted"><th className="py-2 font-medium">Paid by</th><th className="font-medium">Amount</th><th className="font-medium">Total paid</th><th className="font-medium">Transaction</th></tr></thead>
                <tbody>{rows.map((r) => (
                  <tr key={r.hash + r.amount} className="border-t border-soft">
                    <td className="py-3">{r.byTracker ? "Tracker" : "Driver (gasless)"}</td><td className="font-semibold">{money(r.amount)}</td><td>{money(r.total)}</td>
                    <td>{explorerTx(r.hash) ? <a className="inline-flex items-center gap-1 font-mono" href={explorerTx(r.hash)} target="_blank" rel="noreferrer">{short(r.hash)} <ExternalLink size={14} aria-hidden /></a> : <span className="font-mono">{short(r.hash)}</span>}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-5">
          <section className="flex flex-col gap-3 rounded-[28px] bg-ink p-6 text-ground">
            <h2 className="flex items-center gap-2 text-xl font-black"><Timer size={20} aria-hidden /> Status</h2>
            {[["Paid until", a.status === 1 ? date(a.paidUntil) : "—"], ["Locks in", a.status === 1 ? (overdue ? "Locked now" : countdown(lockAt(a), now)) : "—"], ["Fares wallet", `${money(a.fares)} tUSD8`], ["Tracker", a.tracker === zeroAddress ? "Revoked" : short(a.tracker)], ["Extensions used", `${a.extUsed} of ${a.terms.maxExtensions}`]].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 border-t border-[#34322E] pt-2.5 text-[15px]"><span className="text-dim">{k}</span><span>{v}</span></div>
            ))}
            {isOwner && a.status === 1 && <Button variant="light" disabled={isPending || a.tracker === zeroAddress} onClick={() => act("setTracker", [id, zeroAddress, 0n], "Tracker key revoked.")}>Revoke tracker key</Button>}
          </section>
          <Card className="flex flex-col gap-3">
            <h2 className="flex items-center gap-2 text-xl font-black"><UserRound size={20} aria-hidden /> Rules</h2>
            <div className="flex justify-between border-t border-soft pt-2.5"><span className="text-muted">Driver</span><span>{short(a.driver)}</span></div>
            <div className="flex justify-between border-t border-soft pt-2.5"><span className="text-muted">Arbiter</span><span>{a.arbiter === zeroAddress ? "None" : short(a.arbiter)}</span></div>
            {isOwner && <Button disabled={isPending || !!repoReason} onClick={() => act("repossess", [id], "Vehicle repossessed.")}>Repossess vehicle</Button>}
            {isArbiter && <Button variant="ghost" disabled={isPending || !overdue} onClick={() => act("approveRepossession", [id], "Repossession approved.")}>Approve repossession</Button>}
            {repoReason && <p className="text-sm text-muted">Repossession unavailable: {repoReason}</p>}
            {isOwner && a.status === 0 && <Button variant="ghost" disabled={isPending} onClick={() => act("cancel", [id], "Agreement cancelled.")}>Cancel agreement</Button>}
            {msg && <p role="status" className="text-sm font-semibold">{msg}</p>}
            <Link href="/driver" className="text-sm font-semibold underline">Open the driver app</Link>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}

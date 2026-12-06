"use client";

import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { AppShell, EmptyState } from "@/components/AppShell";
import { VehicleArt } from "@/components/VehicleArt";
import { LinkButton, Progress, Stat, StatusPill } from "@/components/ui";
import { useAgreements, useNow } from "@/hooks/useOwnRide";
import { artKind, health, KINDS, lockAt, share } from "@/lib/agreement";
import { countdown, date, money } from "@/lib/format";

export default function Fleet() {
  const { address, agreements, isLoading } = useAgreements("owner");
  const now = useNow();
  const live = agreements.filter(({ a }) => a.status <= 2);
  const collected = live.reduce((s, { a }) => s + a.paid, 0n);
  const outstanding = live.filter(({ a }) => a.status === 1).reduce((s, { a }) => s + (a.terms.price - a.paid), 0n);
  const states = live.map(({ a }) => health(a, now));
  const attention = states.filter((h) => h === "grace" || h === "locked").length;

  return (
    <AppShell title="Fleet" sub={address ? `${live.length} vehicles` : "Connect the owner wallet to see your fleet"}
      actions={<LinkButton href="/app/new"><Plus size={18} aria-hidden /> New agreement</LinkButton>}>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Collected" value={<>{money(collected)} <span className="text-base font-semibold">tUSD8</span></>} />
        <Stat label="Outstanding" value={<>{money(outstanding)} <span className="text-base font-semibold">tUSD8</span></>} />
        <Stat label="Unlocked" value={<>{states.filter((h) => h === "paid" || h === "grace" || h === "owned").length} <span className="text-base text-muted">of {live.length}</span></>} />
        <Stat label="Needs attention" value={attention} className={attention ? "!bg-accent" : ""} />
      </div>

      {!address ? <EmptyState>Connect your wallet to load agreements you own.</EmptyState>
        : isLoading ? <EmptyState>Loading your fleet…</EmptyState>
        : agreements.length === 0 ? <EmptyState>No vehicles yet. <Link href="/app/new" className="font-semibold text-ink underline">List your first one.</Link></EmptyState>
        : (
          <div className="overflow-x-auto rounded-[28px] bg-card p-2">
            <table className="w-full min-w-[880px] border-collapse text-[16px]">
              <thead>
                <tr className="text-left text-sm text-muted">
                  {["Vehicle", "Driver owns", "Status", "Paid until", "Locks in", ""].map((h) => <th key={h} scope="col" className="px-4 py-3.5 font-medium">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {agreements.map(({ id, a }) => {
                  const h = health(a, now);
                  return (
                    <tr key={String(id)} className="border-t border-soft">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-4">
                          <div className="w-28 rounded-2xl bg-ground p-1"><VehicleArt kind={artKind(a.kind)} /></div>
                          <div><div className="font-semibold">{a.model}</div><div className="text-sm text-muted">{KINDS[a.kind]} · {a.plate || "No plate"} · #{String(id)}</div></div>
                        </div>
                      </td>
                      <td className="w-56 px-4 py-3"><div className="flex items-center gap-3"><div className="flex-1"><Progress value={share(a)} /></div><span className="font-semibold">{share(a).toFixed(0)}%</span></div></td>
                      <td className="px-4 py-3"><StatusPill health={h} /></td>
                      <td className="px-4 py-3">{a.status === 1 ? date(a.paidUntil) : "—"}</td>
                      <td className="px-4 py-3">{a.status === 1 ? (now > lockAt(a) ? "Locked" : countdown(lockAt(a), now)) : "—"}</td>
                      <td className="px-4 py-3 text-right"><Link href={`/app/agreements/${id}`} className="inline-flex items-center gap-1 font-semibold">Open <ArrowRight size={16} aria-hidden /></Link></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
    </AppShell>
  );
}

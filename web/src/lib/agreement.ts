import type { Address } from "viem";

export const KINDS = ["Okada", "Keke", "Car", "Bus"] as const;
export const STATUSES = ["Pending", "Active", "Completed", "Repossessed", "Cancelled"] as const;
export type VehicleKind = "bike" | "keke" | "car";
export const artKind = (k: number): VehicleKind => (k === 0 ? "bike" : k === 1 ? "keke" : "car");

export type Agreement = {
  owner: Address; driver: Address; tracker: Address; arbiter: Address; assistant: Address;
  status: number; kind: number; arbiterApproved: boolean; extUsed: number;
  paid: bigint; carry: bigint; fares: bigint; start: bigint; paidUntil: bigint; extra: bigint;
  extWindow: bigint; nextTrackerSlot: bigint; trackerAgentId: bigint; vinHash: `0x${string}`;
  terms: { price: bigint; deposit: bigint; instalment: bigint; period: number; grace: number; extension: number; maxExtensions: number };
  model: string; plate: string;
};

export type Health = "pending" | "paid" | "grace" | "locked" | "owned" | "closed";

export function health(a: Agreement, now: number): Health {
  if (a.status === 0) return "pending";
  if (a.status === 2) return "owned";
  if (a.status !== 1) return "closed";
  const lockAt = Number(a.paidUntil) + a.terms.grace + Number(a.extra);
  if (now <= Number(a.paidUntil)) return "paid";
  return now <= lockAt ? "grace" : "locked";
}

export const healthLabel: Record<Health, string> = {
  pending: "Awaiting deposit", paid: "Unlocked", grace: "In grace", locked: "Locked", owned: "Owned by driver", closed: "Closed",
};

export const share = (a: Agreement) => (a.terms.price ? Number((a.paid * 10000n) / a.terms.price) / 100 : 0);
export const paymentsLeft = (a: Agreement) =>
  a.terms.instalment ? Number((a.terms.price - a.paid + a.terms.instalment - 1n) / a.terms.instalment) : 0;
export const lockAt = (a: Agreement) => Number(a.paidUntil) + a.terms.grace + Number(a.extra);

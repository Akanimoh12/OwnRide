import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { Health } from "@/lib/agreement";
import { healthLabel } from "@/lib/agreement";

const base = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-[17px] font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";
const variants = {
  dark: "bg-ink text-ground hover:bg-black",
  accent: "bg-accent text-ink hover:brightness-105",
  ghost: "border-2 border-ink text-ink hover:bg-ink hover:text-ground",
  light: "border border-[#3a3834] text-ground hover:bg-[#1c1b19]",
} as const;
type Variant = keyof typeof variants;

export function Button({ variant = "dark", className = "", ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type="button" {...p} className={`${base} ${variants[variant]} ${className}`} />;
}

export function LinkButton({ href, variant = "dark", className = "", children }: { href: string; variant?: Variant; className?: string; children: ReactNode }) {
  return <Link href={href} className={`${base} ${variants[variant]} ${className}`}>{children}</Link>;
}

export function Card({ className = "", children }: { className?: string; children: ReactNode }) {
  return <section className={`rounded-[28px] bg-card p-6 ${className}`}>{children}</section>;
}

const pill: Record<Health, string> = {
  pending: "bg-soft text-muted", paid: "bg-[#E3F2E9] text-[#1F5E3D]", grace: "bg-[#FDF0D5] text-warn",
  locked: "bg-[#FBE3E1] text-bad", owned: "bg-ink text-ground", closed: "bg-soft text-muted",
};

export function StatusPill({ health }: { health: Health }) {
  return <span className={`inline-flex rounded-full px-3 py-1.5 text-sm font-semibold ${pill[health]}`}>{healthLabel[health]}</span>;
}

export function Stat({ label, value, sub, className = "" }: { label: string; value: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <div className={`rounded-[22px] bg-card p-5 ${className}`}>
      <div className="text-[15px] text-muted">{label}</div>
      <div className="display mt-1 text-[34px] font-extrabold leading-tight">{value}</div>
      {sub && <div className="mt-1 text-sm text-muted">{sub}</div>}
    </div>
  );
}

export function Progress({ value, marker }: { value: number; marker?: number }) {
  return (
    <div className="relative h-3 rounded-full bg-soft" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-ink transition-[width] duration-700" style={{ width: `${Math.min(100, value)}%` }} />
      {marker !== undefined && <div className="absolute -top-1.5 h-6 w-0.5 bg-accent" style={{ left: `${marker}%` }} />}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm text-muted">
      {label}
      {children}
      {hint && <span className="text-xs">{hint}</span>}
    </label>
  );
}

export const inputCls = "min-h-12 w-full rounded-xl border border-[#D6D1C7] bg-white px-4 text-base text-ink outline-none focus:border-ink";

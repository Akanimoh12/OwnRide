"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CarFront, LayoutGrid, Plus, Radio, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { Logo } from "./Logo";
import { ConnectButton } from "./ConnectButton";
import { chain } from "@/lib/chain";

const nav = [
  { href: "/app", label: "Fleet", icon: LayoutGrid },
  { href: "/app/new", label: "New agreement", icon: Plus },
  { href: "/driver", label: "Driver app", icon: UserRound },
  { href: "/device/1", label: "Tracker", icon: Radio },
];

export function AppShell({ title, sub, actions, children }: { title: string; sub?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  const path = usePathname();
  return (
    <div className="flex min-h-screen flex-wrap items-start">
      <aside className="flex w-full flex-col gap-7 p-6 lg:sticky lg:top-0 lg:h-screen lg:w-64">
        <Logo />
        <nav aria-label="App" className="flex flex-wrap gap-1 text-[16px] font-medium lg:flex-col">
          {nav.map(({ href, label, icon: Icon }) => {
            const on = path === href || (href === "/app" && path.startsWith("/app/agreements"));
            return (
              <Link key={href} href={href} aria-current={on ? "page" : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-xl px-3 ${on ? "bg-ink text-ground" : "hover:bg-soft"}`}>
                <Icon size={18} aria-hidden /> {label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto hidden rounded-2xl border border-line bg-card p-4 text-sm leading-relaxed text-muted lg:block">
          <CarFront size={18} className="mb-2 text-ink" aria-hidden />
          {chain.name} · chain {chain.id}
          <br />Test tokens only.
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-6 pb-16 pt-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[44px] font-black leading-none">{title}</h1>
            {sub && <p className="mt-2 text-lg text-muted">{sub}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-3">{actions}<ConnectButton /></div>
        </div>
        {children}
      </main>
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="rounded-[28px] border-2 border-dashed border-line p-10 text-center text-lg text-muted">{children}</div>;
}

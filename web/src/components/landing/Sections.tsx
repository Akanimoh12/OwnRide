"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, BadgeCheck, Ban, FileLock2, Gauge, KeyRound, ReceiptText } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { VehicleArt } from "../VehicleArt";
import { LinkButton } from "../ui";
import { Reveal } from "./Reveal";
import type { VehicleKind } from "@/lib/agreement";

const MS = 5000;

function useCycle(count: number) {
  const [i, setI] = useState(0);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((v) => (v + 1) % count), MS);
    return () => clearInterval(t);
  }, [count, tick]);
  return { i, go: (n: number) => (setI(n), setTick((t) => t + 1)) };
}

function Dots({ count, active, go, light, labels }: { count: number; active: number; go: (n: number) => void; light?: boolean; labels: string[] }) {
  return (
    <div role="group" aria-label="Slides" className="mt-4 flex gap-1.5">
      {Array.from({ length: count }, (_, n) => (
        <button key={n} type="button" onClick={() => go(n)} aria-label={`Show ${labels[n]}`} aria-pressed={n === active} className="px-1 py-4">
          <span className={`relative block h-3 overflow-hidden rounded-full transition-[width] duration-500 ${n === active ? "w-16" : "w-3"} ${light ? "bg-[#3A3834]" : "bg-[#D6D1C7]"}`}>
            {n === active && <span key={`${active}`} className={`absolute inset-y-0 left-0 rounded-full ${light ? "bg-ground" : "bg-ink"}`} style={{ animation: `fill-bar ${MS}ms linear forwards` }} />}
          </span>
        </button>
      ))}
    </div>
  );
}

const H2 = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <Reveal><h2 className={`text-[clamp(56px,7vw,104px)] font-black leading-[0.92] tracking-[-0.045em] ${className}`}>{children}</h2></Reveal>
);

const TICKER = ["Cars", "Keke", "Okada", "Gasless payments", "Title NFT", "Auto lock and unlock", "Built on QDay"];

export function Marquee() {
  const items = [...TICKER, ...TICKER];
  return (
    <section aria-label="Highlights" className="relative z-10 overflow-hidden bg-ink py-6 text-ground">
      <div className="display flex w-max gap-14 whitespace-nowrap text-[34px] font-extrabold" style={{ animation: "marquee 28s linear infinite" }}>
        {items.map((t, n) => (
          <span key={n} className="flex items-center gap-14">{t}<span className="h-3 w-3 rotate-45 bg-accent" aria-hidden /></span>
        ))}
      </div>
    </section>
  );
}

const VEHICLES: { kind: VehicleKind; label: string; line: string; freq: string; term: string; bg: string; fg: string }[] = [
  { kind: "bike", label: "Okada", line: "For riders and dispatch.", freq: "Pays daily", term: "12–18 months", bg: "#E4DED2", fg: "#111111" },
  { kind: "keke", label: "Keke", line: "For tricycle drivers.", freq: "Pays daily", term: "18–24 months", bg: "#111111", fg: "#F3F1EC" },
  { kind: "car", label: "Car", line: "For ride-hailing and private buyers.", freq: "Pays weekly", term: "2–4 years", bg: "#FFFFFF", fg: "#111111" },
];

export function VehicleCarousel() {
  const { i, go } = useCycle(VEHICLES.length);
  return (
    <section id="vehicles" className="mx-auto max-w-[1360px] px-6 pb-16 pt-28 lg:px-8">
      <H2 className="mb-11">One app.<br />Any ride.</H2>
      <div className="overflow-hidden rounded-[44px]">
        <motion.div className="flex" animate={{ x: `-${i * 100}%` }} transition={{ duration: 0.9, ease: [0.7, 0, 0.2, 1] }}>
          {VEHICLES.map((v, n) => (
            <article key={v.kind} className="flex min-h-[560px] w-full shrink-0 flex-wrap items-center gap-8 p-10 lg:p-14" style={{ background: v.bg, color: v.fg }} aria-hidden={n !== i}>
              <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-6">
                <span className="display text-xl font-bold opacity-70">0{n + 1} / 03</span>
                <h3 className="text-[clamp(72px,9vw,140px)] font-black leading-[0.9] tracking-[-0.05em]">{v.label}</h3>
                <p className="text-2xl">{v.line}</p>
                <div className="flex flex-wrap gap-2.5 text-[19px] font-semibold">
                  {[v.freq, v.term, "10% deposit"].map((c) => <span key={c} className="rounded-full border-2 px-5 py-3" style={{ borderColor: v.fg }}>{c}</span>)}
                </div>
              </div>
              <div className="min-w-0 flex-[1_1_520px]"><VehicleArt kind={v.kind} spin={n === i} /></div>
            </article>
          ))}
        </motion.div>
      </div>
      <div className="flex justify-center"><Dots count={VEHICLES.length} active={i} go={go} labels={VEHICLES.map((v) => v.label)} /></div>
    </section>
  );
}

function StepCard({ n, title, line, top, className, children }: { n: string; title: string; line: string; top: number; className: string; children: ReactNode }) {
  return (
    <article className={`sticky flex min-h-[520px] flex-wrap items-center gap-10 rounded-[44px] p-10 shadow-[0_-20px_60px_rgba(17,17,17,0.1)] lg:p-14 ${className}`} style={{ top }}>
      <div className="flex flex-[1_1_420px] flex-col gap-5">
        <span className="display text-8xl font-black leading-none">{n}</span>
        <h3 className="text-6xl font-black leading-none">{title}</h3>
        <p className="text-2xl opacity-75">{line}</p>
      </div>
      <div className="min-w-0 flex-[1_1_420px]">{children}</div>
    </article>
  );
}

export function Steps() {
  return (
    <section id="how" className="mx-auto max-w-[1360px] px-6 pb-10 pt-20 lg:px-8">
      <H2 className="mb-12">Four steps<br />to the title.</H2>
      <div className="flex flex-col gap-10">
        <StepCard n="01" title="List it." line="Pick the vehicle. Set the terms. Mint the title." top={96} className="bg-card">
          <div className="rounded-[32px] bg-ground p-6"><VehicleArt kind="bike" /></div>
        </StepCard>
        <StepCard n="02" title="Pay the deposit." line="One tap. No gas." top={124} className="bg-ink text-ground">
          <div className="flex flex-col gap-3.5 text-[22px] font-bold">
            <div className="flex justify-between rounded-[26px] bg-ground px-7 py-6 text-ink"><span>Deposit</span><span>400 tUSD8</span></div>
            <div className="flex items-center gap-3 rounded-[26px] bg-accent px-7 py-6 text-ink"><BadgeCheck aria-hidden /> Paid. Vehicle unlocked.</div>
          </div>
        </StepCard>
        <StepCard n="03" title="The tracker pays." line="Fares in. Instalments out. Nothing else." top={152} className="bg-accent">
          <div className="rounded-[32px] bg-card p-6"><VehicleArt kind="keke" spin /></div>
        </StepCard>
        <StepCard n="04" title="Own it." line="Last payment. Title moves to the driver." top={180} className="bg-[#E4DED2]">
          <div className="flex flex-col gap-2.5 rounded-[32px] bg-ink p-8 text-ground">
            <span className="text-lg text-dim">OwnRide Title #12</span>
            <span className="display text-[44px] font-black">100% · Emeka</span>
            <span className="font-mono text-lg text-accent">Transferred to driver</span>
          </div>
        </StepCard>
      </div>
    </section>
  );
}

export function Fair() {
  const cols = [
    { who: "Drivers", dark: false, items: ["Your share, live.", "No repossession in grace.", "Protected after a third is paid."] },
    { who: "Owners", dark: true, items: ["Returns arrive on time.", "Missed payment? It locks.", "One dashboard, whole fleet."] },
  ];
  return (
    <section className="mx-auto max-w-[1360px] px-6 py-24 lg:px-8">
      <H2 className="mb-11">Fair to<br />both sides.</H2>
      <div className="grid gap-5 md:grid-cols-2">
        {cols.map((c, n) => (
          <Reveal key={c.who} delay={n * 0.12}>
            <div className={`flex h-full flex-col gap-5 rounded-[40px] p-11 ${c.dark ? "bg-ink text-ground" : "bg-card"}`}>
              <span className={`display text-[40px] font-black ${c.dark ? "text-accent" : ""}`}>{c.who}</span>
              {c.items.map((t) => <span key={t} className={`border-t-2 pt-4 text-[26px] font-semibold ${c.dark ? "border-[#3A3834]" : "border-ink"}`}>{t}</span>)}
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

const SAFETY = [
  { icon: KeyRound, title: "One payee.", line: "Pays this agreement. Nothing else." },
  { icon: Gauge, title: "Capped.", line: "One instalment per period. Max." },
  { icon: Ban, title: "Revocable.", line: "Kill the key in one tap." },
  { icon: ReceiptText, title: "On record.", line: "Every payment has a hash." },
];

export function Safety() {
  const { i, go } = useCycle(SAFETY.length);
  const f = SAFETY[i];
  return (
    <section id="safety" className="bg-ink text-ground">
      <div className="mx-auto flex max-w-[1360px] flex-wrap items-center gap-12 px-6 py-28 lg:px-8">
        <div className="flex-[1_1_460px]"><H2>Stolen key?<br /><span className="text-accent">Still can&apos;t pay.</span></H2></div>
        <div className="min-w-0 flex-[1_1_520px]">
          <div className="relative min-h-[360px]">
            <AnimatePresence mode="wait">
              <motion.div key={i} initial={{ opacity: 0, y: 40, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -30 }}
                transition={{ duration: 0.6, ease: [0.2, 0.7, 0.2, 1] }}
                className="absolute inset-0 flex flex-col justify-end gap-4 rounded-[40px] border border-[#34322E] p-12">
                <f.icon size={44} className="text-accent" aria-hidden />
                <span className="display text-[22px] font-bold text-accent">0{i + 1} / 04</span>
                <span className="display text-[64px] font-black leading-none">{f.title}</span>
                <span className="text-[26px] text-dim">{f.line}</span>
              </motion.div>
            </AnimatePresence>
          </div>
          <Dots count={SAFETY.length} active={i} go={go} light labels={SAFETY.map((s) => s.title)} />
        </div>
      </div>
    </section>
  );
}

export function Cta() {
  return (
    <section className="mx-auto max-w-[1360px] px-6 py-28 lg:px-8">
      <Reveal>
        <div className="flex flex-wrap items-center justify-between gap-8 rounded-[48px] bg-accent px-10 py-16 lg:px-14">
          <h2 className="text-[clamp(56px,7vw,112px)] font-black leading-[0.9] tracking-[-0.05em]">Your first<br />vehicle. Today.</h2>
          <LinkButton href="/app/new" className="min-h-[72px] px-9 text-[21px]"><FileLock2 size={22} aria-hidden /> List a vehicle <ArrowRight size={22} aria-hidden /></LinkButton>
        </div>
      </Reveal>
    </section>
  );
}

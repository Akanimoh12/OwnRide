"use client";

import Link from "next/link";
import { motion } from "framer-motion";

const links = [
  { href: "/app", label: "Owner app" }, { href: "/driver", label: "Driver app" },
  { href: "/device/1", label: "Tracker" }, { href: "#safety", label: "Safety" },
];

export function Footer() {
  return (
    <footer className="relative overflow-hidden bg-ink text-ground">
      <div className="relative z-10 mx-auto flex max-w-[1360px] flex-wrap justify-between gap-6 px-6 pt-14 text-lg lg:px-8">
        <nav aria-label="Footer" className="flex flex-wrap gap-8">
          {links.map((l) => <Link key={l.href} href={l.href} className="hover:text-accent">{l.label}</Link>)}
        </nav>
        <span className="text-dim">Aevum testnet · test tokens only</span>
      </div>
      <div className="relative pt-10 text-center">
        <motion.div aria-hidden initial={{ opacity: 0, y: 80 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 1.2, ease: [0.2, 0.7, 0.2, 1] }}
          className="display translate-y-[10%] whitespace-nowrap bg-gradient-to-b from-[rgba(243,241,236,0.22)] to-transparent bg-clip-text text-[clamp(110px,20.5vw,320px)] font-black leading-[0.8] tracking-[-0.06em] text-transparent [-webkit-text-stroke:2.5px_#F3F1EC]">
          OwnRide
        </motion.div>
        <div aria-hidden className="pointer-events-none absolute -bottom-[38%] -left-[10%] -right-[10%] h-[70%]">
          <div className="absolute bottom-0 left-0 h-full w-[55%] rounded-full bg-ink blur-[40px]" style={{ animation: "drift 9s ease-in-out infinite" }} />
          <div className="absolute -bottom-[10%] left-[30%] h-[95%] w-1/2 rounded-full bg-ink blur-[46px]" style={{ animation: "drift 11s ease-in-out 2s infinite" }} />
          <div className="absolute bottom-0 right-0 h-full w-1/2 rounded-full bg-ink blur-[40px]" style={{ animation: "drift 10s ease-in-out 1s infinite" }} />
        </div>
      </div>
      <span className="sr-only">OwnRide</span>
    </footer>
  );
}

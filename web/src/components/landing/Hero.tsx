"use client";

import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { VehicleArt } from "../VehicleArt";
import { LinkButton } from "../ui";

const ease = [0.2, 0.7, 0.2, 1] as const;
const line = (i: number) => ({ initial: { opacity: 0, y: 70 }, animate: { opacity: 1, y: 0 }, transition: { duration: 1, delay: 0.12 * i, ease } });

export function Hero() {
  const { scrollY } = useScroll();
  const x = useTransform(scrollY, [0, 900], ["0%", "14%"]);
  const y = useTransform(scrollY, [0, 900], [0, 380]);
  const rotate = useTransform(scrollY, [0, 900], [0, 2]);
  const scale = useTransform(scrollY, [0, 900], [1, 0.94]);

  return (
    <section id="top" className="relative z-20 mx-auto flex max-w-[1360px] flex-wrap items-stretch gap-10 px-6 pb-28 pt-10 lg:px-8">
      <div className="flex min-w-0 flex-[1_1_520px] flex-col justify-center gap-9">
        <h1 className="text-[clamp(76px,10vw,156px)] font-black leading-[0.88] tracking-[-0.055em]">
          <motion.span className="block" {...line(0)}>Drive it.</motion.span>
          <motion.span className="block" {...line(1)}>Pay it.</motion.span>
          <motion.span className="block text-accent [-webkit-text-stroke:2px_#111]" {...line(2)}>Own it.</motion.span>
        </h1>
        <motion.p {...line(3)} className="max-w-[480px] text-2xl leading-snug text-muted">
          Hire purchase for cars, keke and okada. Every payment on-chain. The last one hands over the title.
        </motion.p>
        <motion.div {...line(4)} className="flex flex-wrap gap-3.5">
          <LinkButton href="/app" className="min-h-16 px-8 text-[19px]">Launch app <ArrowRight size={20} aria-hidden /></LinkButton>
          <LinkButton href="#how" variant="ghost" className="min-h-16 px-8 text-[19px]">How it works</LinkButton>
        </motion.div>
      </div>

      <div className="relative min-h-[640px] min-w-0 flex-[1_1_600px] rounded-[44px] bg-accent">
        <motion.div className="absolute left-8 top-8 min-w-[230px] rounded-[22px] bg-card px-6 py-5"
          animate={{ y: [0, -12, 0] }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}>
          <div className="text-[15px] text-muted">Emeka owns</div>
          <div className="display text-5xl font-black">47%</div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-soft"><div className="h-full w-[47%] bg-ink" /></div>
        </motion.div>
        <motion.div className="absolute right-8 top-10 flex items-center gap-2.5 rounded-full bg-ink px-5 py-3.5 text-[17px] font-semibold text-ground"
          animate={{ y: [0, -12, 0] }} transition={{ duration: 5, delay: 1.2, repeat: Infinity, ease: "easeInOut" }}>
          <span className="h-3 w-3 rounded-full bg-[#4ADE80]" aria-hidden /> Unlocked
        </motion.div>
        <motion.div className="absolute -left-[16%] -right-[6%] bottom-9" style={{ x, y, rotate, scale }}>
          <motion.div initial={{ opacity: 0, x: "45%" }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 1.4, delay: 0.2, ease }}>
            <VehicleArt kind="car" spin />
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}

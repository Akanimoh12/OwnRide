import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Hero } from "@/components/landing/Hero";
import { Cta, Fair, Marquee, Safety, Steps, VehicleCarousel } from "@/components/landing/Sections";
import { Footer } from "@/components/landing/Footer";
import { LinkButton } from "@/components/ui";

export default function Home() {
  return (
    <div className="overflow-x-clip">
      <header className="relative z-30 mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-4 px-6 py-6 lg:px-8">
        <Logo />
        <nav aria-label="Main" className="flex flex-wrap gap-8 text-lg font-medium">
          <Link href="#vehicles">Vehicles</Link>
          <Link href="#how">How it works</Link>
          <Link href="#safety">Safety</Link>
        </nav>
        <LinkButton href="/app" className="text-lg">Launch app <ArrowRight size={18} aria-hidden /></LinkButton>
      </header>
      <Hero />
      <Marquee />
      <VehicleCarousel />
      <Steps />
      <Fair />
      <Safety />
      <Cta />
      <Footer />
    </div>
  );
}

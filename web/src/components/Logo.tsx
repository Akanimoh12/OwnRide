import Link from "next/link";

export function Logo({ href = "/", light = false }: { href?: string; light?: boolean }) {
  return (
    <Link href={href} className="flex items-center gap-3" aria-label="OwnRide home">
      <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${light ? "bg-ground" : "bg-ink"}`}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <circle cx="7" cy="16" r="3" fill="none" stroke={light ? "#111" : "#F3F1EC"} strokeWidth="2" />
          <circle cx="17" cy="16" r="3" fill="none" stroke={light ? "#111" : "#F3F1EC"} strokeWidth="2" />
          <path d="M4 12 L8 7 H15 L20 12" fill="none" stroke="#FF7A3D" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className={`display text-[26px] font-black ${light ? "text-ground" : "text-ink"}`}>OwnRide</span>
    </Link>
  );
}

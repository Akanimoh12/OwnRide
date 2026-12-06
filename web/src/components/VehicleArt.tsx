import type { VehicleKind } from "@/lib/agreement";

type Props = { kind: VehicleKind; tone?: string; spin?: boolean; className?: string };
const TONES: Record<VehicleKind, string> = { car: "#2F5D8A", keke: "#F2B705", bike: "#C8371E" };
const OUT = { stroke: "#111", strokeWidth: 2.5, strokeLinejoin: "round" as const };

function Wheel({ cx, cy, r, rim, spin, spokes = true }: { cx: number; cy: number; r: number; rim: number; spin?: boolean; spokes?: boolean }) {
  const k = rim * 0.75;
  return (
    <g className={spin ? "wheel-spin" : undefined}>
      <circle cx={cx} cy={cy} r={r} fill="#161616" />
      <circle cx={cx} cy={cy} r={rim} fill="#c9ccd1" />
      {spokes && (
        <path d={`M${cx},${cy - k} L${cx},${cy + k} M${cx - k},${cy} L${cx + k},${cy} M${cx - k * 0.7},${cy - k * 0.7} L${cx + k * 0.7},${cy + k * 0.7} M${cx + k * 0.7},${cy - k * 0.7} L${cx - k * 0.7},${cy + k * 0.7}`} stroke="#7d828a" strokeWidth={2.2} />
      )}
      <circle cx={cx} cy={cy} r={rim * 0.28} fill="#5b6067" />
    </g>
  );
}

function SpokedWheel({ cx, cy, spin }: { cx: number; cy: number; spin?: boolean }) {
  return (
    <g className={spin ? "wheel-spin" : undefined}>
      <circle cx={cx} cy={cy} r={31} fill="none" stroke="#161616" strokeWidth={10} />
      <circle cx={cx} cy={cy} r={22} fill="none" stroke="#c9ccd1" strokeWidth={2} />
      <path d={`M${cx},${cy - 22} L${cx},${cy + 22} M${cx - 22},${cy} L${cx + 22},${cy} M${cx - 16},${cy - 16} L${cx + 16},${cy + 16} M${cx + 16},${cy - 16} L${cx - 16},${cy + 16}`} stroke="#c9ccd1" strokeWidth={1.2} />
      <circle cx={cx} cy={cy} r={5} fill="#5b6067" />
    </g>
  );
}

/** Side-view vehicle illustrations used across the app. Wheels spin when `spin` is set. */
export function VehicleArt({ kind, tone, spin, className }: Props) {
  const c = tone ?? TONES[kind];
  const label = kind === "car" ? "Car, side view" : kind === "keke" ? "Keke tricycle, side view" : "Okada motorcycle, side view";
  return (
    <svg viewBox="0 0 400 220" role="img" aria-label={label} className={className ?? "h-auto w-full"}>
      <ellipse cx="200" cy="195" rx="175" ry="9" fill="#000" opacity="0.14" />
      {kind === "car" && (
        <>
          <path d="M30,150 L32,128 Q36,117 52,114 L96,109 Q122,80 152,72 L250,69 Q278,71 302,99 L354,107 Q372,111 375,127 L377,150 Q377,159 368,161 L340,161 A35,35 0 0 0 270,161 L130,161 A35,35 0 0 0 60,161 L38,161 Q30,159 30,150 Z" fill={c} {...OUT} />
          <path d="M31,140 L376,140 L377,150 Q377,159 368,161 L340,161 A35,35 0 0 0 270,161 L130,161 A35,35 0 0 0 60,161 L38,161 Q30,159 30,150 Z" fill="#000" opacity="0.16" />
          <path d="M112,109 Q134,84 157,78 L244,76 Q265,78 287,105 Z" fill="#1d2630" />
          <path d="M124,104 Q140,88 158,83 L196,82 L196,104 Z" fill="#fff" opacity="0.14" />
          <rect x="197" y="76" width="6" height="32" fill={c} />
          <path d="M200,110 L200,158 M112,112 L112,150 M288,108 L290,150" stroke="#000" opacity="0.25" strokeWidth={1.6} />
          <rect x="150" y="120" width="18" height="4" rx="2" fill="#000" opacity="0.35" />
          <rect x="240" y="120" width="18" height="4" rx="2" fill="#000" opacity="0.35" />
          <path d="M360,112 Q372,114 374,124 L356,124 Z" fill="#ffd27a" />
          <rect x="31" y="120" width="9" height="12" rx="2" fill="#c62f24" />
          <Wheel cx={95} cy={161} r={30} rim={18} spin={spin} />
          <Wheel cx={305} cy={161} r={30} rim={18} spin={spin} />
        </>
      )}
      {kind === "keke" && (
        <>
          <path d="M40,56 Q42,30 72,28 L318,30 Q346,32 350,56 L350,62 L40,62 Z" fill="#1b1b1b" />
          <rect x="54" y="60" width="9" height="40" fill="#1b1b1b" />
          <path d="M80,120 L80,96 Q80,88 90,88 L168,88 Q176,88 176,96 L176,120 Z" fill="#3b3b3b" />
          <path d="M226,120 L228,102 Q229,96 236,96 L258,96 Q264,96 263,102 L262,120 Z" fill="#3b3b3b" />
          <path d="M266,100 L292,92" stroke="#1b1b1b" strokeWidth={5} strokeLinecap="round" />
          <path d="M48,158 L48,104 Q48,92 60,92 L118,92 L118,118 L272,118 L292,88 Q302,70 322,62 L340,61 Q352,62 353,76 L356,150 Q357,160 347,161 L338,161 A31,31 0 0 0 278,161 L140,161 A31,31 0 0 0 80,161 L56,161 Q48,161 48,158 Z" fill={c} {...OUT} />
          <path d="M300,66 L342,64 L346,104 L294,108 Z" fill="#1d2630" />
          <path d="M306,70 L322,69 L304,102 L298,103 Z" fill="#fff" opacity="0.16" />
          <rect x="48" y="130" width="308" height="8" fill="#000" opacity="0.18" />
          <circle cx="350" cy="124" r="7" fill="#ffd27a" />
          <rect x="49" y="106" width="7" height="12" rx="2" fill="#c62f24" />
          <Wheel cx={110} cy={163} r={25} rim={13} spin={spin} />
          <Wheel cx={308} cy={163} r={25} rim={13} spin={spin} />
        </>
      )}
      {kind === "bike" && (
        <>
          <path d="M205,150 Q140,150 62,140" fill="none" stroke="#a9adb3" strokeWidth={9} strokeLinecap="round" />
          <path d="M92,155 L182,138" stroke="#2a2a2a" strokeWidth={7} strokeLinecap="round" />
          <path d="M112,150 L132,104" stroke="#a9adb3" strokeWidth={5} strokeLinecap="round" />
          <path d="M302,156 L272,62" stroke="#a9adb3" strokeWidth={7} strokeLinecap="round" />
          <path d="M258,58 L292,50" stroke="#1b1b1b" strokeWidth={5} strokeLinecap="round" />
          <rect x="172" y="106" width="64" height="40" rx="8" fill="#5b6067" />
          <path d="M180,114 L228,114 M180,122 L228,122 M180,130 L228,130" stroke="#3a3e44" strokeWidth={2} />
          <path d="M68,104 L104,94 L184,98 L168,122 L98,122 Z" fill={c} />
          <path d="M96,95 Q100,84 122,84 L186,86 Q192,95 182,100 L102,102 Z" fill="#1b1b1b" />
          <path d="M176,94 Q186,70 226,69 L264,78 Q270,96 252,106 L190,110 Z" fill={c} {...OUT} />
          <path d="M196,84 Q206,74 232,74 L250,78" fill="none" stroke="#fff" opacity="0.35" strokeWidth={3} strokeLinecap="round" />
          <path d="M262,66 Q286,58 296,78 L288,92 Q272,90 262,80 Z" fill={c} />
          <circle cx="292" cy="78" r="8" fill="#ffd27a" />
          <path d="M270,122 Q302,100 334,124" fill="none" stroke={c} strokeWidth={6} strokeLinecap="round" />
          <path d="M58,118 Q86,100 120,116" fill="none" stroke={c} strokeWidth={6} strokeLinecap="round" />
          <SpokedWheel cx={90} cy={158} spin={spin} />
          <SpokedWheel cx={304} cy={158} spin={spin} />
        </>
      )}
    </svg>
  );
}

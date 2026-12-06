import { formatUnits, parseUnits } from "viem";
import { TOKEN_DECIMALS } from "./config";

export const toUsd = (v: bigint | number) => formatUnits(BigInt(v), TOKEN_DECIMALS);
export const fromUsd = (v: string | number) => parseUnits(String(v || 0), TOKEN_DECIMALS);
export const money = (v: bigint | number) =>
  Number(toUsd(v)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const short = (a?: string) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "");
export const date = (s: bigint | number) =>
  new Date(Number(s) * 1000).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function countdown(target: number, now: number) {
  const d = Math.max(0, target - now);
  const h = Math.floor(d / 3600), m = Math.floor((d % 3600) / 60), s = d % 60;
  if (h > 48) return `${Math.floor(h / 24)} days`;
  return h > 0 ? `${h}h ${m}m` : `${m}m ${String(s).padStart(2, "0")}s`;
}

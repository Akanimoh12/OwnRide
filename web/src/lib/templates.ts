import type { VehicleKind } from "./agreement";

const DAY = 86400;
export type Template = {
  kind: VehicleKind; code: number; label: string; model: string; tone: string;
  price: number; deposit: number; instalment: number; period: number; grace: number; term: string;
};

/** Starting terms per vehicle type. Owners can change every number before creating the agreement. */
export const TEMPLATES: Template[] = [
  { kind: "bike", code: 0, label: "Okada", model: "Bajaj Boxer 150", tone: "#C8371E", price: 900, deposit: 90, instalment: 4, period: DAY, grace: 2 * DAY, term: "12–18 months" },
  { kind: "keke", code: 1, label: "Keke", model: "Bajaj RE", tone: "#F2B705", price: 1600, deposit: 160, instalment: 6, period: DAY, grace: 3 * DAY, term: "18–24 months" },
  { kind: "car", code: 2, label: "Car", model: "Toyota Corolla 2014", tone: "#2F5D8A", price: 4000, deposit: 400, instalment: 25, period: 7 * DAY, grace: 3 * DAY, term: "2–4 years" },
];

/** Demo timing: one "period" is two minutes so a full cycle fits in a live demo. */
export const DEMO_TIMING = { period: 120, grace: 60, extension: 180 };

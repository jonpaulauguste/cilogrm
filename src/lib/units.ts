/**
 * Weights are stored in kg (numeric, 2 dp). The UI shows the member's unit.
 * Conversions round so a value survives a round trip: 100 kg → 220.5 lb → 100 kg.
 */
export type WeightUnit = "kg" | "lb";

const LB_PER_KG = 2.2046226218;

/** kg from the database → number to display (1 dp, trailing zeros dropped). */
export function toDisplayWeight(kg: number | null, unit: WeightUnit): number | null {
  if (kg === null) return null;
  const value = unit === "lb" ? kg * LB_PER_KG : kg;
  return Math.round(value * 10) / 10;
}

/** Number typed by the member → kg to store (2 dp, the column's precision). */
export function toStoredKg(value: number, unit: WeightUnit): number {
  const kg = unit === "lb" ? value / LB_PER_KG : value;
  return Math.round(kg * 100) / 100;
}

/** The heaviest weight the database accepts (workout_sets.weight_kg check). */
export const MAX_WEIGHT_KG = 1000;

/**
 * Keeps what a member types into a weight field parseable: digits and at
 * most one decimal point, with one decimal place ("1.2.3" → "1.2",
 * "82.55" → "82.5"). A comma counts as a decimal point, as many phone
 * keyboards outside the US show one.
 */
export function sanitizeWeightInput(raw: string): string {
  const cleaned = raw.replace(/,/g, ".").replace(/[^0-9.]/g, "");
  const dot = cleaned.indexOf(".");
  if (dot === -1) return cleaned;
  const whole = cleaned.slice(0, dot);
  const fraction = cleaned
    .slice(dot + 1)
    .replace(/\./g, "")
    .slice(0, 1);
  return `${whole}.${fraction}`;
}

/** Step for the +/- buttons: 2.5 kg plates, 5 lb plates. */
export function weightStep(unit: WeightUnit): number {
  return unit === "lb" ? 5 : 2.5;
}

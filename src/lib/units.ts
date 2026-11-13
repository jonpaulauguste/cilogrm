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

/** Step for the +/- buttons: 2.5 kg plates, 5 lb plates. */
export function weightStep(unit: WeightUnit): number {
  return unit === "lb" ? 5 : 2.5;
}

import type { Food, FoodLogEntry, MacroTotals } from "./types";

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * per100 × grams / 100, rounded to 0.1 exactly like Postgres numeric does.
 * Both inputs have one decimal place, so working in integer tenths avoids
 * float error (10.7 × 1.5 is 16.0499… in floating point, but 16.1 in SQL).
 */
function scale(per100: number, grams: number): number {
  const product = Math.round(per100 * 10) * Math.round(grams * 10); // ×100
  return Math.round(product / 1000) / 10;
}

/** Macros for `grams` of a food. Matches the database's generated columns. */
export function macrosFor(food: Food, grams: number): MacroTotals {
  return {
    kcal: scale(food.kcal_100, grams),
    protein: scale(food.protein_100, grams),
    carbs: scale(food.carbs_100, grams),
    fat: scale(food.fat_100, grams),
  };
}

/** Sum a list of entries (a meal or a whole day). */
export function sumEntries(
  entries: Pick<FoodLogEntry, "kcal" | "protein_g" | "carbs_g" | "fat_g">[],
) {
  const total = entries.reduce(
    (acc, e) => ({
      kcal: acc.kcal + e.kcal,
      protein: acc.protein + e.protein_g,
      carbs: acc.carbs + e.carbs_g,
      fat: acc.fat + e.fat_g,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
  return {
    kcal: Math.round(total.kcal),
    protein: round1(total.protein),
    carbs: round1(total.carbs),
    fat: round1(total.fat),
  };
}

/**
 * Labels give macros per serving; we store per 100 g. Returns null if the
 * serving size is unusable.
 */
export function perServingToPer100(perServing: number, servingGrams: number): number | null {
  if (!Number.isFinite(perServing) || !Number.isFinite(servingGrams) || servingGrams <= 0)
    return null;
  return round1((perServing / servingGrams) * 100);
}

/** 0–1 progress toward a target, for rings and bars. Over target clamps to 1. */
export function progress(value: number, target: number | null): number {
  if (!target || target <= 0) return 0;
  return Math.min(Math.max(value / target, 0), 1);
}

/**
 * Plausibility check for per-100 g macros from an external source. Some
 * branded USDA rows are simply wrong; we'd rather hide them than log them.
 */
export function isPlausible(
  food: Pick<Food, "kcal_100" | "protein_100" | "carbs_100" | "fat_100">,
) {
  const { kcal_100, protein_100, carbs_100, fat_100 } = food;
  const values = [kcal_100, protein_100, carbs_100, fat_100];
  if (values.some((v) => !Number.isFinite(v) || v < 0)) return false;
  if (kcal_100 > 1000 || protein_100 + carbs_100 + fat_100 > 105) return false;
  // Energy should roughly agree with Atwater factors (4/4/9 kcal per gram).
  // Generous tolerance: fibre, alcohol and sugar alcohols skew it.
  const atwater = protein_100 * 4 + carbs_100 * 4 + fat_100 * 9;
  return Math.abs(atwater - kcal_100) <= Math.max(60, kcal_100 * 0.35);
}

import { z } from "zod";

import { isPlausible } from "./macros";
import type { Food } from "./types";

/*
 * Parses USDA FoodData Central /foods/search results into our Food shape.
 * Kept free of server-only imports so it can be unit tested.
 *
 * Search results report nutrients per 100 g for every data type (Branded
 * rows too: their label values are normalised to 100 g). Nutrient numbers:
 * 208 energy (kcal), 957/958 Atwater energy (Foundation foods lack 208),
 * 203 protein, 205 carbs (by difference), 204 fat.
 */

const nutrient = z.object({
  nutrientNumber: z.string().optional(),
  unitName: z.string().optional(),
  value: z.number().optional(),
});

const usdaFood = z.object({
  fdcId: z.number().int().positive(),
  description: z.string().min(1),
  dataType: z.string().optional(),
  brandName: z.string().nullish(),
  brandOwner: z.string().nullish(),
  servingSize: z.number().nullish(),
  servingSizeUnit: z.string().nullish(),
  householdServingFullText: z.string().nullish(),
  foodMeasures: z
    .array(z.object({ disseminationText: z.string().nullish(), gramWeight: z.number().nullish() }))
    .nullish(),
  foodNutrients: z.array(nutrient).default([]),
});

export const usdaSearchResponse = z.object({
  foods: z.array(z.unknown()).default([]),
});

const round1 = (n: number) => Math.round(n * 10) / 10;

/** "GREEK YOGURT" → "Greek yogurt"; mixed-case text is left alone. */
export function tidyCase(text: string): string {
  const trimmed = text.trim().replace(/\s+/g, " ");
  if (trimmed !== trimmed.toUpperCase()) return trimmed;
  const lower = trimmed.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

function pick(nutrients: z.infer<typeof nutrient>[], ...numbers: string[]): number | null {
  for (const n of numbers) {
    const hit = nutrients.find((x) => x.nutrientNumber === n && typeof x.value === "number");
    // Energy also comes in kJ (268); only accept kcal for energy numbers.
    if (
      hit &&
      !(numbers.includes("208") && hit.unitName && hit.unitName.toUpperCase() !== "KCAL")
    ) {
      return hit.value ?? null;
    }
  }
  return null;
}

function serving(food: z.infer<typeof usdaFood>): Pick<Food, "serving_g" | "serving_label"> {
  const unit = food.servingSizeUnit?.toLowerCase();
  // Branded: label serving. ml is treated as ~g (close enough for drinks).
  if (
    food.servingSize &&
    food.servingSize > 0 &&
    unit &&
    ["g", "grm", "ml", "mlt"].includes(unit)
  ) {
    return {
      serving_g: round1(food.servingSize),
      serving_label: food.householdServingFullText
        ? food.householdServingFullText.toLowerCase().slice(0, 60)
        : null,
    };
  }
  // Survey foods: the first household measure ("1 cup", "1 medium").
  const measure = food.foodMeasures?.find((m) => m.gramWeight && m.gramWeight > 0);
  if (measure?.gramWeight) {
    return {
      serving_g: round1(measure.gramWeight),
      serving_label: measure.disseminationText?.slice(0, 60) ?? null,
    };
  }
  return { serving_g: null, serving_label: null };
}

/** One USDA search hit → Food, or null if it's malformed or implausible. */
export function parseUsdaFood(raw: unknown): Food | null {
  const parsed = usdaFood.safeParse(raw);
  if (!parsed.success) return null;
  const food = parsed.data;
  const n = food.foodNutrients;

  const protein = pick(n, "203") ?? 0;
  const carbs = pick(n, "205") ?? 0;
  const fat = pick(n, "204") ?? 0;
  // Fall back to Atwater factors only when no energy value is reported.
  const kcal = pick(n, "208", "957", "958") ?? protein * 4 + carbs * 4 + fat * 9;

  const result: Food = {
    source: "usda",
    external_id: String(food.fdcId),
    custom_food_id: null,
    name: tidyCase(food.description).slice(0, 120),
    brand:
      food.brandName || food.brandOwner
        ? tidyCase(food.brandName || food.brandOwner || "").slice(0, 80)
        : null,
    kcal_100: round1(kcal),
    protein_100: round1(protein),
    carbs_100: round1(carbs),
    fat_100: round1(fat),
    ...serving(food),
  };
  return isPlausible(result) ? result : null;
}

/** Parse a whole response, dropping bad rows and duplicate names. */
export function parseUsdaSearch(raw: unknown): Food[] {
  const parsed = usdaSearchResponse.safeParse(raw);
  if (!parsed.success) return [];
  const seen = new Set<string>();
  const foods: Food[] = [];
  for (const item of parsed.data.foods) {
    const food = parseUsdaFood(item);
    if (!food) continue;
    const key = `${food.name.toLowerCase()}|${food.brand?.toLowerCase() ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    foods.push(food);
  }
  return foods;
}

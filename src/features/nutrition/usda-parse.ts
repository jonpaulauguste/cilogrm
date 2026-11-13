import { z } from "zod";

import { isPlausible } from "./macros";
import type { Food, Serving } from "./types";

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

// "1 large", "1 slice", "1 bar": how people actually count food.
const NATURAL_UNIT =
  /^1 (extra large|small|medium|large|jumbo|slice|piece|egg|item|serving|bar|link|patty|fillet|breast|thigh|drumstick|wing|cookie|muffin|bagel|tortilla|container|packet|pouch|bottle|can|stick|scoop|banana|apple)\b/i;
const MEASURING_UNIT =
  /\b(cup|oz|ounce|tbsp|tablespoon|tsp|teaspoon|fl oz|ml|liter|pint|quart)s?\b/i;

/** Lower is better: natural single units, then other "1 …" units, then cups/oz. */
export function servingRank(label: string): number {
  if (NATURAL_UNIT.test(label)) return 0;
  if (/^1 /.test(label) && !MEASURING_UNIT.test(label)) return 1;
  return 2;
}

export function servingsFrom(food: z.infer<typeof usdaFood>): Serving[] {
  const servings: Serving[] = [];
  const unit = food.servingSizeUnit?.toLowerCase();
  // Branded: the label serving. ml is treated as ~g (close enough for drinks).
  if (
    food.servingSize &&
    food.servingSize > 0 &&
    unit &&
    ["g", "grm", "ml", "mlt"].includes(unit)
  ) {
    const g = round1(food.servingSize);
    servings.push({
      label: food.householdServingFullText
        ? food.householdServingFullText.toLowerCase().slice(0, 60)
        : `${g} g serving`,
      g,
    });
  }
  // Survey foods: household measures ("1 large", "1 slice", "1 cup").
  const seen = new Set(servings.map((s) => s.label));
  for (const m of food.foodMeasures ?? []) {
    const label = m.disseminationText?.trim().slice(0, 60);
    if (!label || !m.gramWeight || m.gramWeight <= 0 || seen.has(label)) continue;
    if (/quantity not specified/i.test(label)) continue;
    seen.add(label);
    servings.push({ label, g: round1(m.gramWeight) });
  }
  // Stable sort: USDA's own order is kept within each rank.
  return servings
    .map((s, i) => ({ s, i }))
    .sort((a, b) => servingRank(a.s.label) - servingRank(b.s.label) || a.i - b.i)
    .map(({ s }) => s)
    .slice(0, 8);
}

/** One USDA search hit → Food, or null if it's malformed or implausible. */
export function parseUsdaFood(raw: unknown): Food | null {
  const parsed = usdaFood.safeParse(raw);
  if (!parsed.success) return null;
  const food = parsed.data;
  const n = food.foodNutrients;
  const servings = servingsFrom(food);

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
    serving_g: servings[0]?.g ?? null,
    serving_label: servings[0]?.label ?? null,
    ...(servings.length > 0 && { servings }),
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

/**
 * Shared nutrition types (client + server). Macros are always per 100 g; a
 * logged entry multiplies them by its quantity (docs/adr/0004).
 */

export const MEALS = ["breakfast", "lunch", "dinner", "snack"] as const;
export type Meal = (typeof MEALS)[number];

/** "ai" is an estimate from a description or photo, not a database lookup. */
export type FoodSource = "usda" | "off" | "custom" | "ai";

/** A way to measure a food, e.g. { label: "1 large", g: 50 }. */
export interface Serving {
  label: string;
  g: number;
}

/** A food you can log: a search result, a recent food or a custom food. */
export interface Food {
  source: FoodSource;
  /** USDA fdcId / barcode; null for custom foods and AI estimates. */
  external_id: string | null;
  custom_food_id: string | null;
  name: string;
  brand: string | null;
  kcal_100: number;
  protein_100: number;
  carbs_100: number;
  fat_100: number;
  /** A natural portion, if the source has one ("1 container" = 150 g). */
  serving_g: number | null;
  serving_label: string | null;
  /**
   * Every known serving, natural units first (search results only). Not
   * stored: a log entry keeps the one serving it was measured in.
   */
  servings?: Serving[];
}

export interface RecentFood extends Food {
  last_quantity_g: number;
  times: number;
}

export interface FoodLogEntry extends Food {
  id: string;
  meal: Meal;
  quantity_g: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export interface MacroTotals {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface MacroTargets {
  kcal: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
}

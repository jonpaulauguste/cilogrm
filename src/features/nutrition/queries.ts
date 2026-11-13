import "server-only";

import { createClient } from "@/lib/supabase/server";

import { sumEntries } from "./macros";
import type { Food, FoodLogEntry, Meal, RecentFood } from "./types";

/*
 * Read side. Everything here is the caller's own data (RLS: owner-only), so
 * plain table queries are fine; no SECURITY DEFINER needed.
 */

const ENTRY_COLUMNS =
  "id, meal, source, external_id, custom_food_id, name, brand, kcal_100, protein_100, carbs_100, fat_100, serving_g, serving_label, quantity_g, kcal, protein_g, carbs_g, fat_g";

// PostgREST returns numeric columns as numbers already; Number() guards
// against the generated types widening them, and keeps the shape explicit.
const num = (v: unknown) => Number(v ?? 0);
const numOrNull = (v: unknown) => (v === null || v === undefined ? null : Number(v));

function toFood(row: Record<string, unknown>): Food {
  return {
    source: row.source as Food["source"],
    external_id: (row.external_id as string | null) ?? null,
    custom_food_id: (row.custom_food_id as string | null) ?? null,
    name: row.name as string,
    brand: (row.brand as string | null) ?? null,
    kcal_100: num(row.kcal_100),
    protein_100: num(row.protein_100),
    carbs_100: num(row.carbs_100),
    fat_100: num(row.fat_100),
    serving_g: numOrNull(row.serving_g),
    serving_label: (row.serving_label as string | null) ?? null,
  };
}

/** Every entry for one day, in the order it was logged. */
export async function getDayLog(date: string): Promise<FoodLogEntry[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("food_logs")
    .select(ENTRY_COLUMNS)
    .eq("logged_on", date)
    .order("created_at");
  if (error) throw new Error(`Failed to load food log: ${error.message}`);
  return data.map((row) => ({
    ...toFood(row),
    id: row.id,
    meal: row.meal as Meal,
    quantity_g: num(row.quantity_g),
    kcal: num(row.kcal),
    protein_g: num(row.protein_g),
    carbs_g: num(row.carbs_g),
    fat_g: num(row.fat_g),
  }));
}

/** Calories eaten on a day (Home's "kcal" stat). */
export async function getDayKcal(date: string): Promise<number> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("food_logs")
    .select("kcal, protein_g, carbs_g, fat_g")
    .eq("logged_on", date);
  if (error) throw new Error(`Failed to load calories: ${error.message}`);
  return sumEntries(
    data.map((r) => ({
      kcal: num(r.kcal),
      protein_g: num(r.protein_g),
      carbs_g: num(r.carbs_g),
      fat_g: num(r.fat_g),
    })),
  ).kcal;
}

export async function getRecentFoods(): Promise<RecentFood[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("recent_foods", { p_limit: 30 });
  if (error) throw new Error(`Failed to load recent foods: ${error.message}`);
  return data.map((row) => ({
    ...toFood(row),
    last_quantity_g: num(row.last_quantity_g),
    times: row.times,
  }));
}

export async function getCustomFoods(): Promise<Food[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("custom_foods")
    .select("id, name, brand, kcal_100, protein_100, carbs_100, fat_100, serving_g, serving_label")
    .order("name");
  if (error) throw new Error(`Failed to load your foods: ${error.message}`);
  return data.map((row) =>
    toFood({ ...row, source: "custom", external_id: null, custom_food_id: row.id }),
  );
}

export interface SavedBodyStats {
  height_cm: number;
  weight_kg: number;
  birth_year: number;
  sex: "male" | "female" | "unspecified";
  activity: "sedentary" | "light" | "moderate" | "very" | "extra";
  goal: "cut" | "maintain" | "bulk";
}

/** Your saved calculator inputs, if any (owner-only table). */
export async function getBodyStats(): Promise<SavedBodyStats | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("body_stats")
    .select("height_cm, weight_kg, birth_year, sex, activity, goal")
    .maybeSingle();
  if (error) throw new Error(`Failed to load body stats: ${error.message}`);
  return data
    ? { ...data, height_cm: Number(data.height_cm), weight_kg: Number(data.weight_kg) }
    : null;
}

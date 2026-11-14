"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireMember } from "@/lib/auth/dal";
import { addDays } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

import { GeminiError, estimateMealWithGemini, isGeminiConfigured } from "./gemini";
import { perServingToPer100 } from "./macros";
import type { EstimatedItem } from "./meal-estimate";
import {
  bodyStatsInput,
  customFoodInput,
  estimateMealInput,
  isoDate,
  logFoodInput,
  logMealInput,
  targetsInput,
  updateEntryInput,
  type BodyStatsInput,
  type CustomFoodInput,
  type EstimateMealInput,
  type LogFoodInput,
  type LogMealInput,
} from "./schemas";
import type { Food } from "./types";

/*
 * Write-side Server Actions. Each is a public endpoint: validate with Zod,
 * re-check membership, and let RLS enforce ownership.
 */

export type ActionResult<T = undefined> =
  ({ ok: true } & (T extends undefined ? object : { data: T })) | { ok: false; message: string };

const refresh = () => {
  revalidatePath("/log/food");
  revalidatePath("/");
};

/** Friendly messages for the limits the database enforces. */
function message(error: { hint?: string | null }, fallback: string): string {
  if (error.hint === "food_log_limit") return "That day is full (100 entries).";
  if (error.hint === "custom_food_limit") return "You've reached 500 custom foods.";
  return fallback;
}

export async function logFood(input: LogFoodInput): Promise<ActionResult> {
  await requireMember();
  const parsed = logFoodInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Check the amount and try again." };
  const { date, meal, quantity_g, food } = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("food_logs").insert({
    logged_on: date,
    meal,
    quantity_g,
    ...food,
  });
  if (error) return { ok: false, message: message(error, "Couldn't log that. Try again.") };
  refresh();
  return { ok: true };
}

/** Log every item of an estimated meal in one insert (all or nothing). */
export async function logMeal(input: LogMealInput): Promise<ActionResult> {
  await requireMember();
  const parsed = logMealInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Check the amounts and try again." };
  const { date, meal, items } = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase
    .from("food_logs")
    .insert(items.map(({ quantity_g, food }) => ({ logged_on: date, meal, quantity_g, ...food })));
  if (error) return { ok: false, message: message(error, "Couldn't log that. Try again.") };
  refresh();
  return { ok: true };
}

/** Turn AI meal estimates on (after reading the disclosure) or off. */
export async function setAiMeals(enabled: boolean): Promise<ActionResult> {
  await requireMember();
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_ai_meals", { p_enabled: enabled === true });
  if (error) return { ok: false, message: "Couldn't save that. Try again." };
  revalidatePath("/", "layout");
  return { ok: true };
}

const AI_FAILURE: Record<GeminiError["kind"], string> = {
  unconfigured: "Meal estimates aren't set up yet.",
  busy: "The estimator is busy right now. Try again in a minute.",
  failed: "Couldn't estimate that. Try again.",
};

/**
 * Estimate the foods in a described or photographed meal. Nothing is saved:
 * the member reviews the items and logs them with logMeal(). The photo goes
 * straight to Google and is never written to our database or storage.
 */
export async function estimateMeal(
  input: EstimateMealInput,
): Promise<ActionResult<{ items: EstimatedItem[]; remaining: number }>> {
  await requireMember();
  const parsed = estimateMealInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Describe the meal or add a photo." };
  // Checked before the allowance is spent.
  if (!isGeminiConfigured()) return { ok: false, message: AI_FAILURE.unconfigured };

  // Opt-in and the daily cap are enforced in the database (claim_ai_meal).
  const supabase = await createClient();
  const { data: remaining, error } = await supabase.rpc("claim_ai_meal");
  if (error) {
    if (error.hint === "ai_meals_off")
      return { ok: false, message: "Turn on meal estimates first." };
    if (error.hint === "ai_budget_spent")
      return {
        ok: false,
        message:
          "Meal estimates are paused for everyone until midnight UTC. Log it by search instead.",
      };
    return { ok: false, message: AI_FAILURE.failed };
  }
  if (remaining < 0) {
    return { ok: false, message: "You've used today's estimates. They reset at midnight UTC." };
  }

  try {
    const items = await estimateMealWithGemini(parsed.data);
    return { ok: true, data: { items, remaining } };
  } catch (error) {
    const kind = error instanceof GeminiError ? error.kind : "failed";
    return { ok: false, message: AI_FAILURE[kind] };
  }
}

export async function updateEntry(input: z.input<typeof updateEntryInput>): Promise<ActionResult> {
  await requireMember();
  const parsed = updateEntryInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Check the amount and try again." };
  const { id, meal, quantity_g } = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("food_logs").update({ meal, quantity_g }).eq("id", id);
  if (error) return { ok: false, message: "Couldn't save that. Try again." };
  refresh();
  return { ok: true };
}

export async function deleteEntry(id: string): Promise<ActionResult> {
  await requireMember();
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return { ok: false, message: "Unknown entry." };

  const supabase = await createClient();
  const { error } = await supabase.from("food_logs").delete().eq("id", parsed.data);
  if (error) return { ok: false, message: "Couldn't delete that. Try again." };
  refresh();
  return { ok: true };
}

/** Copy the previous day's entries onto `date`. */
export async function copyPreviousDay(date: string): Promise<ActionResult<{ copied: number }>> {
  await requireMember();
  const parsed = isoDate.safeParse(date);
  if (!parsed.success) return { ok: false, message: "Unknown day." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("copy_food_day", {
    p_from: addDays(parsed.data, -1),
    p_to: parsed.data,
  });
  if (error) return { ok: false, message: message(error, "Couldn't copy. Try again.") };
  refresh();
  return { ok: true, data: { copied: data } };
}

/** Create a custom food from label values (per serving). Returns it ready to log. */
export async function createCustomFood(input: CustomFoodInput): Promise<ActionResult<Food>> {
  await requireMember();
  const parsed = customFoodInput.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the values." };
  }
  const f = parsed.data;
  const per100 = {
    kcal_100: perServingToPer100(f.kcal, f.serving_g),
    protein_100: perServingToPer100(f.protein, f.serving_g),
    carbs_100: perServingToPer100(f.carbs, f.serving_g),
    fat_100: perServingToPer100(f.fat, f.serving_g),
  };
  if (Object.values(per100).some((v) => v === null)) {
    return { ok: false, message: "Check the serving size." };
  }
  if (per100.kcal_100! > 1000 || per100.protein_100! + per100.carbs_100! + per100.fat_100! > 100) {
    return { ok: false, message: "Those macros don't fit in that serving size." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("custom_foods")
    .insert({
      name: f.name,
      brand: f.brand || null,
      serving_g: f.serving_g,
      serving_label: f.serving_label || null,
      kcal_100: per100.kcal_100!,
      protein_100: per100.protein_100!,
      carbs_100: per100.carbs_100!,
      fat_100: per100.fat_100!,
    })
    .select("id, name, brand, kcal_100, protein_100, carbs_100, fat_100, serving_g, serving_label")
    .single();
  if (error) return { ok: false, message: message(error, "Couldn't save that food.") };

  revalidatePath("/log/food");
  return {
    ok: true,
    data: {
      source: "custom",
      external_id: null,
      custom_food_id: data.id,
      name: data.name,
      brand: data.brand,
      kcal_100: Number(data.kcal_100),
      protein_100: Number(data.protein_100),
      carbs_100: Number(data.carbs_100),
      fat_100: Number(data.fat_100),
      serving_g: data.serving_g === null ? null : Number(data.serving_g),
      serving_label: data.serving_label,
    },
  };
}

/** Settings → Nutrition targets (form action). */
export async function setTargets(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const profile = await requireMember();
  const parsed = targetsInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, message: "Calories 800–10,000; grams must be whole numbers." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update(parsed.data).eq("id", profile.id);
  if (error) return { ok: false, message: "Couldn't save targets." };
  revalidatePath("/", "layout");
  return { ok: true };
}

/** TDEE calculator: remember the stats and apply the suggested targets. */
export async function saveBodyStats(input: BodyStatsInput): Promise<ActionResult> {
  const profile = await requireMember();
  const parsed = bodyStatsInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Check your height, weight and age." };
  const { targets, ...stats } = parsed.data;

  const supabase = await createClient();
  const { error: statsError } = await supabase
    .from("body_stats")
    .upsert(stats, { onConflict: "user_id" });
  if (statsError) return { ok: false, message: "Couldn't save your stats." };

  const { error } = await supabase.from("profiles").update(targets).eq("id", profile.id);
  if (error) return { ok: false, message: "Couldn't save targets." };
  revalidatePath("/", "layout");
  return { ok: true };
}

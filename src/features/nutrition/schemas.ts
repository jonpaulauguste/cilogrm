import { z } from "zod";

import { MEALS } from "./types";

/*
 * Server-side validation for nutrition actions. Mirrors the database CHECK
 * constraints, so bad input gets a friendly error instead of a 23514.
 */

export const isoDate = z.iso.date();
export const meal = z.enum(MEALS);
export const grams = z.number().min(0.1).max(5000);

const per100 = (max: number) => z.number().min(0).max(max);

/** The food snapshot that goes into a log entry. */
export const foodSnapshot = z
  .object({
    source: z.enum(["usda", "off", "custom", "ai"]),
    external_id: z.string().trim().min(1).max(40).nullable(),
    custom_food_id: z.uuid().nullable(),
    name: z.string().trim().min(1).max(120),
    brand: z.string().trim().max(80).nullable(),
    kcal_100: per100(1000),
    protein_100: per100(100),
    carbs_100: per100(100),
    fat_100: per100(100),
    serving_g: z.number().min(0.1).max(5000).nullable(),
    serving_label: z.string().trim().max(60).nullable(),
  })
  .refine((f) => (f.source === "custom" || f.source === "ai") === (f.external_id === null), {
    message: "External foods need an id; custom foods and estimates don't",
  })
  .refine((f) => f.source === "custom" || f.custom_food_id === null, {
    message: "Only custom foods reference a custom food",
  });

export const logFoodInput = z.object({
  date: isoDate,
  meal,
  quantity_g: grams,
  food: foodSnapshot,
});
export type LogFoodInput = z.infer<typeof logFoodInput>;

/** Several foods at once: the items of an AI-estimated meal. */
export const logMealInput = z.object({
  date: isoDate,
  meal,
  items: z
    .array(z.object({ quantity_g: grams, food: foodSnapshot }))
    .min(1)
    .max(20),
});
export type LogMealInput = z.infer<typeof logMealInput>;

/** A description, a photo (base64 JPEG), or both. */
export const estimateMealInput = z
  .object({
    text: z.string().trim().max(500).optional(),
    // ~650 kB of image. Server Actions cap the whole request body at 1 MB.
    imageBase64: z
      .string()
      .max(900_000)
      .regex(/^[A-Za-z0-9+/]+=*$/)
      .optional(),
  })
  .refine((v) => Boolean(v.text) || Boolean(v.imageBase64), {
    message: "Describe it or add a photo",
  });
export type EstimateMealInput = z.infer<typeof estimateMealInput>;

export const updateEntryInput = z.object({
  id: z.uuid(),
  meal,
  quantity_g: grams,
});

/** Custom foods are entered per serving (as on a label) and stored per 100 g. */
export const customFoodInput = z.object({
  name: z.string().trim().min(1, "Name it").max(80),
  brand: z.string().trim().max(60).optional(),
  serving_g: z.number().min(1, "Serving size in grams").max(5000),
  serving_label: z.string().trim().max(40).optional(),
  kcal: z.number().min(0).max(5000),
  protein: z.number().min(0).max(1000),
  carbs: z.number().min(0).max(1000),
  fat: z.number().min(0).max(1000),
});
export type CustomFoodInput = z.infer<typeof customFoodInput>;

/** Settings → Nutrition targets. Empty means "no target". */
const optionalInt = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
    z.number().int().min(min).max(max).nullable(),
  );
export const targetsInput = z.object({
  kcal_target: optionalInt(800, 10000),
  protein_target_g: optionalInt(0, 1000),
  carbs_target_g: optionalInt(0, 2000),
  fat_target_g: optionalInt(0, 1000),
});

/** TDEE calculator: stats (always kg / cm) plus the targets the member accepted. */
export const bodyStatsInput = z.object({
  height_cm: z.number().min(100).max(250),
  weight_kg: z.number().min(30).max(300),
  birth_year: z
    .number()
    .int()
    .min(1900)
    .max(new Date().getUTCFullYear() - 13),
  sex: z.enum(["male", "female", "unspecified"]),
  activity: z.enum(["sedentary", "light", "moderate", "very", "extra"]),
  goal: z.enum(["cut", "maintain", "bulk"]),
  targets: z.object({
    kcal_target: z.number().int().min(800).max(10000),
    protein_target_g: z.number().int().min(0).max(1000),
    carbs_target_g: z.number().int().min(0).max(2000),
    fat_target_g: z.number().int().min(0).max(1000),
  }),
});
export type BodyStatsInput = z.infer<typeof bodyStatsInput>;

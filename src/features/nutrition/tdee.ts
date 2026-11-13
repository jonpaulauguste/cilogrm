/*
 * Maintenance calories (TDEE) and suggested targets.
 *
 * BMR uses Mifflin-St Jeor (1990), the most accurate of the common equations
 * for adults in validation studies:
 *   10 × kg + 6.25 × cm − 5 × age + s,  s = +5 (male), −161 (female)
 * "Unspecified" uses the midpoint (−78). TDEE = BMR × activity factor.
 *
 * These are population estimates (typically ±10%). The UI says so; real
 * intake should be adjusted from how your weight actually trends.
 */

export const SEXES = ["male", "female", "unspecified"] as const;
export type Sex = (typeof SEXES)[number];

export const ACTIVITY = {
  sedentary: { factor: 1.2, label: "Sedentary", hint: "Desk job, little exercise" },
  light: { factor: 1.375, label: "Light", hint: "Exercise 1–3 days a week" },
  moderate: { factor: 1.55, label: "Moderate", hint: "Exercise 3–5 days a week" },
  very: { factor: 1.725, label: "Very active", hint: "Hard training 6–7 days a week" },
  extra: { factor: 1.9, label: "Athlete", hint: "Training twice a day or physical job" },
} as const;
export type ActivityLevel = keyof typeof ACTIVITY;

export const GOALS = {
  cut: { adjust: -0.2, label: "Cut", hint: "Lose fat, ~0.5–1% of body weight a week" },
  maintain: { adjust: 0, label: "Maintain", hint: "Hold your weight" },
  bulk: { adjust: 0.1, label: "Lean bulk", hint: "Gain slowly to limit fat gain" },
} as const;
export type Goal = keyof typeof GOALS;

const SEX_CONSTANT: Record<Sex, number> = { male: 5, female: -161, unspecified: -78 };

/** Never suggest less than this (very low intakes need medical supervision). */
export const MIN_SUGGESTED_KCAL = 1200;

export interface BodyStats {
  heightCm: number;
  weightKg: number;
  age: number;
  sex: Sex;
  activity: ActivityLevel;
  goal: Goal;
}

export interface TargetSuggestion {
  bmr: number;
  maintenance: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  /** True when the goal's deficit was limited by MIN_SUGGESTED_KCAL. */
  floored: boolean;
}

const roundTo = (n: number, step: number) => Math.round(n / step) * step;

export function bmr({ heightCm, weightKg, age, sex }: Omit<BodyStats, "activity" | "goal">) {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + SEX_CONSTANT[sex];
}

export function suggestTargets(stats: BodyStats): TargetSuggestion {
  const base = bmr(stats);
  const maintenance = base * ACTIVITY[stats.activity].factor;
  const goalKcal = maintenance * (1 + GOALS[stats.goal].adjust);
  const kcal = roundTo(Math.max(goalKcal, MIN_SUGGESTED_KCAL), 10);

  // Protein: 2.0 g/kg while cutting (protects muscle), 1.8 g/kg otherwise;
  // both within the 1.6–2.2 g/kg range supported for people who lift.
  const protein = Math.round(stats.weightKg * (stats.goal === "cut" ? 2.0 : 1.8));
  // Fat: 25% of calories, but at least 0.6 g/kg for hormonal health.
  const fat = Math.round(Math.max((kcal * 0.25) / 9, stats.weightKg * 0.6));
  // Carbs: whatever is left (4 kcal/g each for protein and carbs, 9 for fat).
  const carbs = Math.max(Math.round((kcal - protein * 4 - fat * 9) / 4), 0);

  return {
    bmr: Math.round(base),
    maintenance: roundTo(maintenance, 10),
    kcal,
    protein,
    carbs,
    fat,
    floored: goalKcal < MIN_SUGGESTED_KCAL,
  };
}

/** Age in whole years from a birth year (±1 year is fine for this formula). */
export function ageFrom(birthYear: number, now: Date = new Date()): number {
  return now.getUTCFullYear() - birthYear;
}

// Unit helpers for the form (storage is always cm / kg).
export const cmFromFeetInches = (feet: number, inches: number) =>
  Math.round((feet * 12 + inches) * 2.54 * 10) / 10;
export function feetInchesFromCm(cm: number): { feet: number; inches: number } {
  const totalInches = Math.round(cm / 2.54);
  return { feet: Math.floor(totalInches / 12), inches: totalInches % 12 };
}

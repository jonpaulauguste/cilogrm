/**
 * Next-session suggestion for one exercise, from the last time it was done.
 *
 * Double progression, the standard rule for intermediate lifters:
 *  - every working set reached the target reps, and none was a grinder
 *    (RPE 9.5 or more): add one plate step (2.5 kg / 5 lb);
 *  - some sets fell short: repeat the weight and chase the reps;
 *  - most sets fell well short (two or more reps under): deload 10%.
 *
 * Pure and unit-tested; the UI shows the result as a hint, never as a value
 * typed into the form.
 */

export interface LastSet {
  weightKg: number | null;
  reps: number | null;
  rpe?: number | null;
}

export type Suggestion =
  | { kind: "increase"; weightKg: number; reps: number }
  | { kind: "repeat"; weightKg: number; reps: number }
  | { kind: "deload"; weightKg: number; reps: number };

/** One plate step in kg for the member's unit, so suggestions land on real plates. */
export function plateStepKg(unit: "kg" | "lb"): number {
  return unit === "lb" ? 5 / 2.2046226218 : 2.5;
}

const roundTo = (value: number, step: number) => Math.round(value / step) * step;

export function suggestNext(
  last: LastSet[],
  targetReps: number,
  unit: "kg" | "lb" = "kg",
): Suggestion | null {
  const sets = last.filter(
    (s): s is { weightKg: number; reps: number; rpe?: number | null } =>
      s.weightKg !== null && s.weightKg > 0 && s.reps !== null,
  );
  if (sets.length === 0 || targetReps < 1) return null;

  // Work from the heaviest weight used: back-off sets don't drive progression.
  const top = Math.max(...sets.map((s) => s.weightKg));
  const working = sets.filter((s) => s.weightKg === top);
  const step = plateStepKg(unit);

  const allHit = working.every((s) => s.reps >= targetReps);
  const grinder = working.some((s) => (s.rpe ?? 0) >= 9.5);
  const wellShort = working.filter((s) => s.reps <= targetReps - 2).length;

  if (allHit && !grinder) {
    return { kind: "increase", weightKg: round2(top + step), reps: targetReps };
  }
  if (wellShort * 2 > working.length) {
    return {
      kind: "deload",
      weightKg: round2(Math.max(step, roundTo(top * 0.9, step))),
      reps: targetReps,
    };
  }
  return { kind: "repeat", weightKg: top, reps: targetReps };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

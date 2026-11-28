import { MAX_WEIGHT_KG, toDisplayWeight, toStoredKg, type WeightUnit } from "@/lib/units";

import type { SessionSetInput } from "./actions";
import type { PreviousSet, WorkoutDetail } from "./queries";

/*
 * The live session's state, as plain data and pure functions (unit tested).
 * The device owns the order: an exercise's position and a set's number are
 * its index in these arrays, so reordering and deleting are array operations,
 * and every save sends the whole snapshot (public.save_sets is idempotent).
 */

export interface SetRow {
  id: string;
  /** As typed, in the member's unit. */
  weight: string;
  reps: string;
  rpe: string;
  done: boolean;
}

export interface ExerciseBlock {
  /** Stable React key; exercise ids can repeat across a session. */
  key: string;
  exercise_id: string;
  name: string;
  bodyweight: boolean;
  sets: SetRow[];
  previous: PreviousSet[];
  /** Routine target (or last session's best reps): drives the suggestion. */
  targetReps: number;
}

export const MAX_SETS = 20;
export const MAX_EXERCISES = 50;

const fmt = (n: number | null) => (n === null ? "" : String(n));

export function fromWorkout(
  workout: WorkoutDetail,
  unit: WeightUnit,
  previous: Record<string, PreviousSet[]>,
  targets: Record<string, number>,
): ExerciseBlock[] {
  return workout.exercises.map((e) => {
    const prev = previous[e.exercise_id] ?? [];
    return {
      key: `${e.position}-${e.exercise_id}`,
      exercise_id: e.exercise_id,
      name: e.name,
      bodyweight: e.kind === "bodyweight_reps",
      previous: prev,
      targetReps: targets[e.exercise_id] ?? Math.max(1, ...prev.map((p) => p.reps ?? 0)),
      sets: e.sets.map((s) => ({
        id: s.id,
        weight: fmt(toDisplayWeight(s.weight_kg, unit)),
        reps: fmt(s.reps),
        rpe: fmt(s.rpe),
        done: s.completed,
      })),
    };
  });
}

/** What was typed, as a number; empty (or a lone ".") means no value. */
export function toNumber(value: string): number | null {
  const n = value.trim() === "" ? NaN : Number(value);
  return Number.isFinite(n) ? n : null;
}

/** RPE as typed: 6–10 in half steps, or null if empty. Undefined if invalid. */
export function parseRpe(value: string): number | null | undefined {
  const n = toNumber(value);
  if (n === null) return null;
  return n >= 6 && n <= 10 && Number.isInteger(n * 2) ? n : undefined;
}

/** Why a row can't be saved as typed, or null if it can. */
export function rowError(row: SetRow, unit: WeightUnit): string | null {
  const weight = toNumber(row.weight);
  if (weight !== null && toStoredKg(weight, unit) > MAX_WEIGHT_KG) {
    return `Weights go up to ${unit === "lb" ? "2,204 lb" : `${MAX_WEIGHT_KG} kg`}.`;
  }
  if (parseRpe(row.rpe) === undefined) return "RPE is 6 to 10, in halves.";
  return null;
}

/**
 * The snapshot to save. Rows that can't be saved as typed are left out (the
 * database keeps their last good values) and reported by id.
 */
export function toSnapshot(
  blocks: ExerciseBlock[],
  unit: WeightUnit,
): { sets: SessionSetInput[]; invalid: Map<string, string> } {
  const sets: SessionSetInput[] = [];
  const invalid = new Map<string, string>();
  blocks.forEach((block, position) =>
    block.sets.forEach((row, index) => {
      const error = rowError(row, unit);
      if (error) {
        invalid.set(row.id, error);
        return;
      }
      const weight = toNumber(row.weight);
      sets.push({
        id: row.id,
        exercise_id: block.exercise_id,
        position,
        set_number: index + 1,
        weight_kg: weight === null ? null : toStoredKg(weight, unit),
        reps: toNumber(row.reps),
        rpe: parseRpe(row.rpe) ?? null,
        done: row.done,
      });
    }),
  );
  return { sets, invalid };
}

/** A new set, copying the last one's numbers (the next set is usually the same). */
export function addSet(block: ExerciseBlock, id: string): ExerciseBlock {
  if (block.sets.length >= MAX_SETS) return block;
  const last = block.sets.at(-1);
  return {
    ...block,
    sets: [
      ...block.sets,
      { id, weight: last?.weight ?? "", reps: last?.reps ?? "", rpe: "", done: false },
    ],
  };
}

export function moveBlock(blocks: ExerciseBlock[], index: number, by: -1 | 1): ExerciseBlock[] {
  const to = index + by;
  if (to < 0 || to >= blocks.length) return blocks;
  const next = [...blocks];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

/** Ticking a set carries its weight into later empty sets of the same exercise. */
export function tick(block: ExerciseBlock, setIndex: number, done: boolean): ExerciseBlock {
  const row = block.sets[setIndex];
  return {
    ...block,
    sets: block.sets.map((s, i) => {
      if (i === setIndex) return { ...s, done };
      if (done && i > setIndex && !s.done && s.weight === "" && row.weight !== "") {
        return { ...s, weight: row.weight };
      }
      return s;
    }),
  };
}

/** The routine shape changed (exercises, order or set counts)? */
export function shapeOf(blocks: ExerciseBlock[]): string {
  return blocks.map((b) => `${b.exercise_id}x${b.sets.length}`).join(",");
}

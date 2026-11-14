import "server-only";

import { createClient } from "@/lib/supabase/server";

import type { Session } from "./chart";

/*
 * Progress reads. Both SQL functions are SECURITY INVOKER, so RLS limits
 * them to the caller's own sets.
 */

export interface LoggedExercise {
  exercise_id: string;
  name: string;
  kind: "weight_reps" | "bodyweight_reps";
  workouts: number;
  last_at: string;
  best_weight_kg: number | null;
  max_reps: number | null;
}

const numOrNull = (v: unknown) => (v === null || v === undefined ? null : Number(v));

export async function getLoggedExercises(): Promise<LoggedExercise[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("logged_exercises");
  if (error) throw new Error(`Failed to load exercises: ${error.message}`);
  return data.map((row) => ({ ...row, best_weight_kg: numOrNull(row.best_weight_kg) }));
}

/** One exercise's sessions, oldest first. */
export async function getExerciseProgress(exerciseId: string): Promise<Session[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("exercise_progress", { p_exercise_id: exerciseId });
  if (error) throw new Error(`Failed to load progress: ${error.message}`);
  return data.map((row) => ({
    ...row,
    best_weight_kg: numOrNull(row.best_weight_kg),
    est_1rm_kg: numOrNull(row.est_1rm_kg),
    volume_kg: Number(row.volume_kg),
  }));
}

/** Name and kind of one exercise (the catalog or your own), or null. */
export async function getExercise(id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("exercises")
    .select("id, name, kind")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Failed to load exercise: ${error.message}`);
  return data;
}

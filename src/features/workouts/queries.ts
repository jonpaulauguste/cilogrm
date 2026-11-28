import "server-only";

import { cache } from "react";

import { createClient } from "@/lib/supabase/server";

/*
 * Read-side data access for routines and workouts. Every query runs as the
 * signed-in member, so RLS limits results to their own rows; nothing here
 * filters by user id for security, only for clarity.
 */

export interface ExerciseOption {
  id: string;
  name: string;
  muscle_group: string;
  kind: "weight_reps" | "bodyweight_reps";
  custom: boolean;
}

export const getExercises = cache(async (): Promise<ExerciseOption[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("exercises")
    .select("id, name, muscle_group, kind, owner_id")
    .order("name");
  if (error) throw new Error(`Failed to load exercises: ${error.message}`);
  return data.map(({ owner_id, ...e }) => ({ ...e, custom: owner_id !== null }));
});

export interface RoutineSummary {
  id: string;
  name: string;
  exercises: { name: string; target_sets: number; target_reps: number; exercise_id: string }[];
}

const ROUTINE_COLUMNS =
  "id, name, routine_exercises(position, target_sets, target_reps, exercise_id, exercises(name))";

type RoutineRow = {
  id: string;
  name: string;
  routine_exercises: {
    position: number;
    target_sets: number;
    target_reps: number;
    exercise_id: string;
    exercises: { name: string } | null;
  }[];
};

function toRoutineSummary(r: RoutineRow): RoutineSummary {
  return {
    id: r.id,
    name: r.name,
    exercises: [...r.routine_exercises]
      .sort((a, b) => a.position - b.position)
      .map((re) => ({
        exercise_id: re.exercise_id,
        name: re.exercises?.name ?? "Exercise",
        target_sets: re.target_sets,
        target_reps: re.target_reps,
      })),
  };
}

export const getRoutines = cache(async (): Promise<RoutineSummary[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("routines")
    .select(ROUTINE_COLUMNS)
    .order("created_at");
  if (error) throw new Error(`Failed to load routines: ${error.message}`);
  return data.map(toRoutineSummary);
});

/** One routine by id (RLS: only your own), or null. */
export async function getRoutine(id: string): Promise<RoutineSummary | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("routines")
    .select(ROUTINE_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Failed to load routine: ${error.message}`);
  return data ? toRoutineSummary(data) : null;
}

export const getActiveWorkout = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workouts")
    .select("id, name, started_at")
    .is("ended_at", null)
    .maybeSingle();
  if (error) throw new Error(`Failed to load active workout: ${error.message}`);
  return data;
});

export interface WorkoutSet {
  id: string;
  exercise_id: string;
  exercise_position: number;
  set_number: number;
  weight_kg: number | null;
  reps: number | null;
  rpe: number | null;
  completed: boolean;
}

export interface WorkoutDetail {
  id: string;
  name: string;
  started_at: string;
  ended_at: string | null;
  notes: string | null;
  routine_id: string | null;
  exercises: {
    exercise_id: string;
    position: number;
    name: string;
    kind: "weight_reps" | "bodyweight_reps";
    sets: WorkoutSet[];
  }[];
}

export async function getWorkout(id: string): Promise<WorkoutDetail | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workouts")
    .select(
      "id, name, started_at, ended_at, notes, routine_id, workout_sets(id, exercise_id, exercise_position, set_number, weight_kg, reps, rpe, completed_at, exercises(name, kind))",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Failed to load workout: ${error.message}`);
  if (!data) return null;

  const byPosition = new Map<number, WorkoutDetail["exercises"][number]>();
  for (const s of [...data.workout_sets].sort(
    (a, b) => a.exercise_position - b.exercise_position || a.set_number - b.set_number,
  )) {
    const group = byPosition.get(s.exercise_position) ?? {
      exercise_id: s.exercise_id,
      position: s.exercise_position,
      name: s.exercises?.name ?? "Exercise",
      kind: s.exercises?.kind ?? "weight_reps",
      sets: [],
    };
    group.sets.push({
      id: s.id,
      exercise_id: s.exercise_id,
      exercise_position: s.exercise_position,
      set_number: s.set_number,
      weight_kg: s.weight_kg === null ? null : Number(s.weight_kg),
      reps: s.reps,
      rpe: s.rpe === null ? null : Number(s.rpe),
      completed: s.completed_at !== null,
    });
    byPosition.set(s.exercise_position, group);
  }

  return {
    id: data.id,
    name: data.name,
    started_at: data.started_at,
    ended_at: data.ended_at,
    notes: data.notes,
    routine_id: data.routine_id,
    exercises: [...byPosition.values()],
  };
}

export interface PreviousSet {
  set_number: number;
  weight_kg: number | null;
  reps: number | null;
}

/**
 * The last finished session's completed sets for each exercise, keyed by
 * exercise id: the "last time" hint and the input to suggestNext().
 */
export async function getPreviousSets(
  exerciseIds: string[],
): Promise<Record<string, PreviousSet[]>> {
  if (exerciseIds.length === 0) return {};
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("previous_sets", { p_exercise_ids: exerciseIds });
  if (error) throw new Error(`Failed to load previous sets: ${error.message}`);
  const byExercise: Record<string, PreviousSet[]> = {};
  for (const row of data) {
    (byExercise[row.exercise_id] ??= []).push({
      set_number: row.set_number,
      weight_kg: row.weight_kg === null ? null : Number(row.weight_kg),
      reps: row.reps,
    });
  }
  return byExercise;
}

/** Logged sets per day (member's timezone) between two ISO dates, inclusive. */
export const getActivity = cache(
  async (from: string, to: string): Promise<Record<string, number>> => {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("activity_by_day", { p_from: from, p_to: to });
    if (error) throw new Error(`Failed to load activity: ${error.message}`);
    return Object.fromEntries(data.map((d) => [d.day, d.sets]));
  },
);

/**
 * Consecutive training days ending today or yesterday, in the member's
 * timezone. Computed in SQL (public.current_streak) so no screen has to load
 * a long activity window just to count it.
 */
export const getCurrentStreak = cache(async (): Promise<number> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("current_streak");
  if (error) throw new Error(`Failed to load streak: ${error.message}`);
  return data ?? 0;
});

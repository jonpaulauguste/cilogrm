"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireMember } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { toStoredKg } from "@/lib/units";

/*
 * Write-side Server Actions. Each is a public endpoint: validate input with
 * Zod, re-check membership, and let RLS + the SQL functions enforce ownership.
 */

const uuid = z.uuid();

const routineSchema = z.object({
  id: uuid.nullable(),
  name: z.string().trim().min(1, "Name your routine").max(40),
  items: z
    .array(
      z.object({
        exercise_id: uuid,
        target_sets: z.number().int().min(1).max(10),
        target_reps: z.number().int().min(1).max(100),
      }),
    )
    .min(1, "Add at least one exercise")
    .max(50),
});

export type SaveRoutineResult = { ok: true } | { ok: false; message: string };

export async function saveRoutine(
  input: z.input<typeof routineSchema>,
): Promise<SaveRoutineResult> {
  await requireMember();
  const parsed = routineSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid routine" };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_routine", {
    p_name: parsed.data.name,
    p_items: parsed.data.items,
    p_id: parsed.data.id ?? undefined, // omitted → null → create
  });
  if (error) {
    console.error("save_routine failed", { code: error.code, hint: error.hint });
    return { ok: false, message: "Couldn't save the routine. Try again." };
  }

  revalidatePath("/log/workout");
  redirect("/log/workout");
}

export async function deleteRoutine(id: string): Promise<void> {
  await requireMember();
  const routineId = uuid.parse(id);
  const supabase = await createClient();
  const { error } = await supabase.from("routines").delete().eq("id", routineId);
  if (error) throw new Error("Couldn't delete the routine");
  revalidatePath("/log/workout");
  redirect("/log/workout");
}

export async function createCustomExercise(
  name: string,
): Promise<{ ok: true; exercise: { id: string; name: string } } | { ok: false; message: string }> {
  const profile = await requireMember();
  const parsed = z.string().trim().min(1).max(60).safeParse(name);
  if (!parsed.success) return { ok: false, message: "1–60 characters" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("exercises")
    .insert({ name: parsed.data, owner_id: profile.id })
    .select("id, name")
    .single();
  if (error) {
    if (error.code === "23505") return { ok: false, message: "You already have that exercise" };
    return { ok: false, message: "Couldn't add the exercise" };
  }
  return { ok: true, exercise: data };
}

export async function startWorkout(routineId: string): Promise<void> {
  await requireMember();
  const id = uuid.parse(routineId);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("start_workout", { p_routine_id: id });

  if (error?.hint === "workout_active") {
    const { data: active } = await supabase
      .from("workouts")
      .select("id")
      .is("ended_at", null)
      .single();
    if (active) redirect(`/workout/${active.id}`);
  }
  if (error || !data) throw new Error("Couldn't start the workout");
  redirect(`/workout/${data}`);
}

const setSchema = z.object({
  setId: uuid,
  weight: z.number().min(0).max(2200).nullable(),
  reps: z.number().int().min(0).max(1000).nullable(),
  done: z.boolean(),
  unit: z.enum(["kg", "lb"]),
});

/** Saves one set row. Called when a set is ticked (or unticked). */
export async function logSet(input: z.input<typeof setSchema>): Promise<{ ok: boolean }> {
  await requireMember();
  const parsed = setSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const { setId, weight, reps, done, unit } = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase
    .from("workout_sets")
    .update({
      weight_kg: weight === null ? null : toStoredKg(weight, unit),
      reps,
      completed_at: done ? new Date().toISOString() : null,
    })
    .eq("id", setId);
  return { ok: !error };
}

const addSetSchema = z.object({
  workoutId: uuid,
  exerciseId: uuid,
  exercisePosition: z.number().int().min(0).max(49),
  setNumber: z.number().int().min(1).max(20),
  weightKg: z.number().min(0).max(1000).nullable(),
  reps: z.number().int().min(0).max(1000).nullable(),
});

export async function addSet(
  input: z.input<typeof addSetSchema>,
): Promise<{ ok: true; id: string } | { ok: false }> {
  const profile = await requireMember();
  const parsed = addSetSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const p = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workout_sets")
    .insert({
      workout_id: p.workoutId,
      user_id: profile.id,
      exercise_id: p.exerciseId,
      exercise_position: p.exercisePosition,
      set_number: p.setNumber,
      weight_kg: p.weightKg,
      reps: p.reps,
    })
    .select("id")
    .single();
  return error ? { ok: false } : { ok: true, id: data.id };
}

export async function finishWorkout(workoutId: string): Promise<void> {
  await requireMember();
  const supabase = await createClient();
  const { error } = await supabase.rpc("finish_workout", { p_workout_id: uuid.parse(workoutId) });
  if (error) throw new Error("Couldn't finish the workout");
  revalidatePath("/", "layout");
  redirect("/profile");
}

export async function discardWorkout(workoutId: string): Promise<void> {
  await requireMember();
  const supabase = await createClient();
  const { error } = await supabase.from("workouts").delete().eq("id", uuid.parse(workoutId));
  if (error) throw new Error("Couldn't discard the workout");
  revalidatePath("/", "layout");
  redirect("/log/workout");
}

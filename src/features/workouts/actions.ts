"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import type { ActionResult } from "@/lib/actions";
import { requireMember } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { MAX_WEIGHT_KG } from "@/lib/units";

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

export async function saveRoutine(input: z.input<typeof routineSchema>): Promise<ActionResult> {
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

/*
 * The next four are form actions that navigate on success. Failures throw:
 * the route's error boundary (src/app/(app)/error.tsx) shows them with a
 * retry, and a malformed id can only come from a hand-crafted request.
 */

export async function deleteRoutine(id: string): Promise<void> {
  await requireMember();
  const routineId = uuid.safeParse(id);
  if (!routineId.success) throw new Error("Unknown routine");
  const supabase = await createClient();
  const { error } = await supabase.from("routines").delete().eq("id", routineId.data);
  if (error) throw new Error("Couldn't delete the routine");
  revalidatePath("/log/workout");
  redirect("/log/workout");
}

export async function createCustomExercise(
  name: string,
): Promise<ActionResult<{ id: string; name: string }>> {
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
  return { ok: true, data };
}

export async function startWorkout(routineId: string): Promise<void> {
  await requireMember();
  const id = uuid.safeParse(routineId);
  if (!id.success) throw new Error("Unknown routine");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("start_workout", { p_routine_id: id.data });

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

// ---------------------------------------------------------------------------
// Live session: the client holds the workout and saves a snapshot of it.
// ---------------------------------------------------------------------------

const sessionSet = z.object({
  id: uuid, // generated on the device, so retries are idempotent
  exercise_id: uuid,
  position: z.number().int().min(0).max(49),
  set_number: z.number().int().min(1).max(20),
  weight_kg: z.number().min(0).max(MAX_WEIGHT_KG).nullable(),
  reps: z.number().int().min(0).max(1000).nullable(),
  rpe: z.number().min(6).max(10).multipleOf(0.5).nullable(),
  done: z.boolean(),
  completed_at: z.iso.datetime({ offset: true }).optional(),
});
const saveSetsInput = z.object({
  workoutId: uuid,
  sets: z.array(sessionSet).max(400),
  deleted: z.array(uuid).max(400),
  /** Editing a finished workout: its post, stats and PRs show elsewhere. */
  finished: z.boolean().optional(),
});

export type SessionSetInput = z.input<typeof sessionSet>;

/**
 * Save the session as the device holds it: every set (inserted or updated by
 * id) and the ids removed, in one transaction (public.save_sets). Sending the
 * same snapshot twice is harmless, which is what lets the client queue and
 * retry freely.
 */
export async function saveSets(input: z.input<typeof saveSetsInput>): Promise<ActionResult> {
  await requireMember();
  const parsed = saveSetsInput.safeParse(input);
  if (!parsed.success) {
    const tooHeavy = parsed.error.issues.some((i) => i.path.includes("weight_kg"));
    return { ok: false, message: tooHeavy ? "Weights go up to 1000 kg." : "Check the sets." };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_sets", {
    p_workout: parsed.data.workoutId,
    p_sets: parsed.data.sets,
    p_deleted: parsed.data.deleted,
  });
  if (error) {
    console.error("save_sets failed", { code: error.code, hint: error.hint });
    return { ok: false, message: "Not saved yet. Retrying…" };
  }
  // A live session changes nothing other screens show until it's finished.
  if (parsed.data.finished) revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveNotes(workoutId: string, notes: string): Promise<ActionResult> {
  await requireMember();
  const id = uuid.safeParse(workoutId);
  const text = z.string().max(1000).safeParse(notes);
  if (!id.success || !text.success)
    return { ok: false, message: "Notes are up to 1000 characters." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("workouts")
    .update({ notes: text.data.trim() || null })
    .eq("id", id.data);
  return error ? { ok: false, message: "Couldn't save notes." } : { ok: true };
}

/** Start a workout with no routine; exercises are added as you go. */
export async function startEmptyWorkout(): Promise<void> {
  await requireMember();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("start_empty_workout");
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

/**
 * Write the finished workout's shape back to its routine: exercises in the
 * order done, set counts, and the reps reached (or the old target).
 */
async function updateRoutineFromWorkout(
  supabase: Awaited<ReturnType<typeof createClient>>,
  workoutId: string,
) {
  const { data: workout } = await supabase
    .from("workouts")
    .select(
      "routine_id, routines(name, routine_exercises(exercise_id, target_reps)), workout_sets(exercise_id, exercise_position, reps)",
    )
    .eq("id", workoutId)
    .single();
  if (!workout?.routine_id || !workout.routines) return;

  const oldTargets = new Map(
    workout.routines.routine_exercises.map((r) => [r.exercise_id, r.target_reps]),
  );
  const byPosition = new Map<number, { exercise_id: string; sets: number; reps: number }>();
  for (const s of workout.workout_sets) {
    const item = byPosition.get(s.exercise_position) ?? {
      exercise_id: s.exercise_id,
      sets: 0,
      reps: 0,
    };
    item.sets += 1;
    item.reps = Math.max(item.reps, s.reps ?? 0);
    byPosition.set(s.exercise_position, item);
  }
  const items = [...byPosition.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, i]) => ({
      exercise_id: i.exercise_id,
      target_sets: Math.min(10, i.sets),
      target_reps: Math.min(100, Math.max(1, oldTargets.get(i.exercise_id) ?? i.reps)),
    }));
  if (items.length === 0) return;
  await supabase.rpc("save_routine", {
    p_name: workout.routines.name,
    p_items: items,
    p_id: workout.routine_id,
  });
}

export async function finishWorkout(workoutId: string, formData: FormData): Promise<void> {
  await requireMember();
  const supabase = await createClient();
  const id = uuid.safeParse(workoutId);
  if (!id.success) throw new Error("Unknown workout");
  const { error } = await supabase.rpc("finish_workout", { p_workout_id: id.data });
  if (error) throw new Error("Couldn't finish the workout");
  if (formData.get("update_routine") === "on") {
    await updateRoutineFromWorkout(supabase, id.data);
  }
  // A finished workout touches nearly every screen (feed, profile, progress,
  // streak, the resume card), so this one is deliberately app-wide.
  revalidatePath("/", "layout");
  redirect("/profile");
}

export async function discardWorkout(workoutId: string): Promise<void> {
  await requireMember();
  const supabase = await createClient();
  const id = uuid.safeParse(workoutId);
  if (!id.success) throw new Error("Unknown workout");
  const { error } = await supabase.from("workouts").delete().eq("id", id.data);
  if (error) throw new Error("Couldn't discard the workout");
  revalidatePath("/");
  revalidatePath("/log/workout");
  redirect("/log/workout");
}

/** Delete a finished workout (its stats and later PR flags update in the database). */
export async function deleteWorkout(workoutId: string): Promise<void> {
  await requireMember();
  const id = uuid.safeParse(workoutId);
  if (!id.success) throw new Error("Unknown workout");
  const supabase = await createClient();
  const { error } = await supabase.from("workouts").delete().eq("id", id.data);
  if (error) throw new Error("Couldn't delete the workout");
  revalidatePath("/", "layout");
  redirect("/profile");
}

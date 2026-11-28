import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { PageTitle, TopBar } from "@/components/shell/top-bar";
import { getExercises, getPreviousSets, getRoutine, getWorkout } from "@/features/workouts/queries";
import { WorkoutSession } from "@/features/workouts/workout-session";
import { requireMember } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Workout" };

/** A workout in progress, or a finished one to review and correct. Yours only. */
export default async function WorkoutPage({ params }: PageProps<"/workout/[id]">) {
  const profile = await requireMember();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  // RLS: another member's workout is simply not found.
  const workout = await getWorkout(id);
  if (!workout) notFound();

  const exerciseIds = workout.exercises.map((e) => e.exercise_id);
  const [previous, routine, exercises] = await Promise.all([
    // A finished workout is its own "last time"; hints are only for live ones.
    workout.ended_at ? Promise.resolve({}) : getPreviousSets(exerciseIds),
    workout.routine_id ? getRoutine(workout.routine_id) : Promise.resolve(null),
    getExercises(),
  ]);
  const targets = Object.fromEntries(
    (routine?.exercises ?? []).map((e) => [e.exercise_id, e.target_reps]),
  );

  return (
    <>
      <TopBar>
        <PageTitle>{workout.name}</PageTitle>
      </TopBar>
      <WorkoutSession
        workout={workout}
        unit={profile.unit_pref}
        previous={previous}
        targets={targets}
        exercises={exercises}
        restSeconds={profile.rest_seconds}
        routineName={routine?.name ?? null}
      />
    </>
  );
}

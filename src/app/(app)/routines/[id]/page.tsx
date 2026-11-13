import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { PageTitle, TopBar } from "@/components/shell/top-bar";
import { SubmitButton } from "@/components/ui/submit-button";
import { deleteRoutine } from "@/features/workouts/actions";
import { getExercises, getRoutine } from "@/features/workouts/queries";
import { RoutineEditor } from "@/features/workouts/routine-editor";
import { requireMember } from "@/lib/auth/dal";

import { RoutineBackLink } from "../back-link";

export const metadata: Metadata = { title: "Edit routine" };

export default async function EditRoutinePage({ params }: PageProps<"/routines/[id]">) {
  await requireMember();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  // RLS: another member's routine id simply isn't found.
  const [routine, exercises] = await Promise.all([getRoutine(id), getExercises()]);
  if (!routine) notFound();

  return (
    <>
      <TopBar className="justify-start gap-1">
        <RoutineBackLink />
        <PageTitle>{routine.name}</PageTitle>
      </TopBar>
      <RoutineEditor
        routineId={routine.id}
        initialName={routine.name}
        initialItems={routine.exercises.map(({ exercise_id, name, target_sets, target_reps }) => ({
          exercise_id,
          name,
          target_sets,
          target_reps,
        }))}
        exercises={exercises}
      />
      <form action={deleteRoutine.bind(null, routine.id)} className="mt-6 px-4 text-center">
        <SubmitButton pendingLabel="Deleting…" className="text-sm font-semibold text-destructive">
          Delete routine
        </SubmitButton>
      </form>
    </>
  );
}

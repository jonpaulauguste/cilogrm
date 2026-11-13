import type { Metadata } from "next";

import { PageTitle, TopBar } from "@/components/shell/top-bar";
import { getExercises } from "@/features/workouts/queries";
import { RoutineEditor } from "@/features/workouts/routine-editor";
import { requireMember } from "@/lib/auth/dal";

import { RoutineBackLink } from "../back-link";

export const metadata: Metadata = { title: "New routine" };

export default async function NewRoutinePage() {
  await requireMember();
  const exercises = await getExercises();

  return (
    <>
      <TopBar className="justify-start gap-1">
        <RoutineBackLink />
        <PageTitle>New routine</PageTitle>
      </TopBar>
      <RoutineEditor routineId={null} initialName="" initialItems={[]} exercises={exercises} />
    </>
  );
}

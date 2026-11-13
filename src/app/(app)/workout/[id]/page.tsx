import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";

import { PageTitle, TopBar } from "@/components/shell/top-bar";
import { getWorkout } from "@/features/workouts/queries";
import { WorkoutSession } from "@/features/workouts/workout-session";
import { requireMember } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Workout" };

export default async function WorkoutPage({ params }: PageProps<"/workout/[id]">) {
  const profile = await requireMember();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  // RLS: another member's workout is simply not found.
  const workout = await getWorkout(id);
  if (!workout) notFound();
  if (workout.ended_at) redirect("/profile");

  return (
    <>
      <TopBar>
        <PageTitle>{workout.name}</PageTitle>
      </TopBar>
      <WorkoutSession workout={workout} unit={profile.unit_pref} />
    </>
  );
}

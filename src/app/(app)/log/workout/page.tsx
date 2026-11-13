import { ChevronRight, Dumbbell, Pencil, Play, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState } from "@/components/shell/empty-state";
import { PageTitle, TopBar } from "@/components/shell/top-bar";
import { SubmitButton } from "@/components/ui/submit-button";
import { startWorkout } from "@/features/workouts/actions";
import { getActiveWorkout, getRoutines } from "@/features/workouts/queries";
import { requireMember } from "@/lib/auth/dal";

import { BackLink } from "../back-link";

export const metadata: Metadata = { title: "Workout" };

/** Log → Workout: pick one of your routines (you always choose; no auto-rotation). */
export default async function LogWorkoutPage() {
  await requireMember();
  const [routines, active] = await Promise.all([getRoutines(), getActiveWorkout()]);

  return (
    <>
      <TopBar
        className="justify-start gap-1"
        end={
          routines.length > 0 && (
            <Link
              href="/routines/new"
              aria-label="New routine"
              className="grid size-10 place-items-center rounded-full"
            >
              <Plus className="size-6" strokeWidth={1.75} aria-hidden />
            </Link>
          )
        }
      >
        <BackLink />
        <PageTitle>Workout</PageTitle>
      </TopBar>

      {active && (
        <Link
          href={`/workout/${active.id}`}
          className="mx-4 mb-4 flex items-center justify-between rounded-2xl bg-primary px-4 py-3.5 text-primary-foreground"
        >
          <span>
            <span className="block text-xs opacity-70">In progress</span>
            <span className="font-semibold">{active.name}</span>
          </span>
          <span className="flex items-center gap-1 text-sm font-semibold">
            Resume <ChevronRight className="size-4" aria-hidden />
          </span>
        </Link>
      )}

      {routines.length === 0 ? (
        <EmptyState
          icon={Dumbbell}
          title="Set up your split"
          hint="Add a routine for each day, like Push, Pull and Legs."
          action={
            <Link
              href="/routines/new"
              className="mt-1 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
            >
              New routine
            </Link>
          }
        />
      ) : (
        <ul className="space-y-3 px-4">
          {routines.map((routine) => (
            <li key={routine.id} className="rounded-2xl border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-semibold">{routine.name}</h2>
                  <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
                    {routine.exercises.map((e) => e.name).join(", ")}
                  </p>
                </div>
                <Link
                  href={`/routines/${routine.id}`}
                  aria-label={`Edit ${routine.name}`}
                  className="-mt-1 -mr-1 grid size-9 shrink-0 place-items-center rounded-full hover:bg-secondary"
                >
                  <Pencil className="size-4" aria-hidden />
                </Link>
              </div>
              {!active && (
                <form action={startWorkout.bind(null, routine.id)} className="mt-3">
                  <SubmitButton
                    pendingLabel="Starting…"
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground transition-transform active:scale-[0.98]"
                  >
                    <Play className="size-4" fill="currentColor" aria-hidden />
                    Start
                  </SubmitButton>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

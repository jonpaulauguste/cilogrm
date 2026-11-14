import { ChevronLeft, ChevronRight, TrendingUp } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState } from "@/components/shell/empty-state";
import { PageTitle, TopBar } from "@/components/shell/top-bar";
import { getLoggedExercises } from "@/features/progress/queries";
import { requireMember } from "@/lib/auth/dal";
import { relativeTime } from "@/lib/relative-time";
import { toDisplayWeight } from "@/lib/units";

export const metadata: Metadata = { title: "Progress" };

const number = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });

/** Every exercise you've logged, most recent first, with your best so far. */
export default async function ProgressPage() {
  const profile = await requireMember();
  const exercises = await getLoggedExercises();

  return (
    <>
      <TopBar className="justify-start gap-1">
        <Link
          href="/profile"
          aria-label="Back"
          className="-ml-2 grid size-10 place-items-center rounded-full"
        >
          <ChevronLeft className="size-7" strokeWidth={1.75} aria-hidden />
        </Link>
        <PageTitle>Progress</PageTitle>
      </TopBar>

      {exercises.length === 0 ? (
        <EmptyState
          icon={TrendingUp}
          title="No lifts yet"
          hint="Finish a workout and your charts start here."
        />
      ) : (
        <ul className="mx-4 divide-y rounded-2xl border">
          {exercises.map((exercise) => {
            const weight = toDisplayWeight(exercise.best_weight_kg, profile.unit_pref);
            const best =
              weight !== null && weight > 0
                ? `${number.format(weight)} ${profile.unit_pref}`
                : `${exercise.max_reps ?? 0} reps`;
            return (
              <li key={exercise.exercise_id}>
                <Link
                  href={`/progress/${exercise.exercise_id}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-secondary/60"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{exercise.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {exercise.workouts} {exercise.workouts === 1 ? "session" : "sessions"} ·{" "}
                      {relativeTime(exercise.last_at)}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1 font-semibold tabular-nums">
                    {best}
                    <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

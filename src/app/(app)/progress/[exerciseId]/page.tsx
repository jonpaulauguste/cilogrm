import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import { PageTitle, TopBar } from "@/components/shell/top-bar";
import { ProgressChart } from "@/features/progress/progress-chart";
import { getExercise, getExerciseProgress } from "@/features/progress/queries";
import { requireMember } from "@/lib/auth/dal";
import { toDisplayWeight } from "@/lib/units";

export const metadata: Metadata = { title: "Progress" };

const number = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });

export default async function ExerciseProgressPage({
  params,
}: PageProps<"/progress/[exerciseId]">) {
  const profile = await requireMember();
  const { exerciseId } = await params;
  if (!z.uuid().safeParse(exerciseId).success) notFound();

  const [exercise, sessions] = await Promise.all([
    getExercise(exerciseId),
    getExerciseProgress(exerciseId),
  ]);
  // RLS: someone else's custom exercise is simply not found.
  if (!exercise) notFound();

  const unit = profile.unit_pref;
  const bodyweight = !sessions.some((s) => (s.best_weight_kg ?? 0) > 0);
  const max = (values: (number | null)[]) =>
    values.reduce<number | null>(
      (best, v) => (v !== null && (best === null || v > best) ? v : best),
      null,
    );
  const weight = (kg: number | null) => {
    const shown = toDisplayWeight(kg, unit);
    return shown === null ? "–" : `${number.format(shown)} ${unit}`;
  };

  const records = bodyweight
    ? [{ label: "most reps", value: String(max(sessions.map((s) => s.max_reps)) ?? "–") }]
    : [
        { label: "heaviest", value: weight(max(sessions.map((s) => s.best_weight_kg))) },
        { label: "est. 1RM", value: weight(max(sessions.map((s) => s.est_1rm_kg))) },
        { label: "most volume", value: weight(max(sessions.map((s) => s.volume_kg))) },
      ];

  return (
    <>
      <TopBar className="justify-start gap-1">
        <Link
          href="/progress"
          aria-label="Back"
          className="-ml-2 grid size-10 shrink-0 place-items-center rounded-full"
        >
          <ChevronLeft className="size-7" strokeWidth={1.75} aria-hidden />
        </Link>
        <span className="min-w-0 truncate">
          <PageTitle>{exercise.name}</PageTitle>
        </span>
      </TopBar>

      <div className="px-4">
        <ProgressChart sessions={sessions} unit={unit} bodyweight={bodyweight} />

        {sessions.length > 0 && (
          <section
            aria-label="Personal records"
            className="mt-6 grid divide-x divide-border rounded-2xl border py-3 text-center"
            style={{ gridTemplateColumns: `repeat(${records.length}, minmax(0, 1fr))` }}
          >
            {records.map(({ label, value }) => (
              <div key={label}>
                <div className="text-lg font-bold tracking-tight tabular-nums">{value}</div>
                <div className="text-xs text-muted-foreground">{label}</div>
              </div>
            ))}
          </section>
        )}
      </div>
    </>
  );
}

"use client";

import { Check, Plus, Timer, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";

import { Spinner } from "@/components/ui/spinner";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  MAX_WEIGHT_KG,
  sanitizeWeightInput,
  toDisplayWeight,
  toStoredKg,
  type WeightUnit,
} from "@/lib/units";
import { cn } from "@/lib/utils";

import { addSet, discardWorkout, finishWorkout, logSet } from "./actions";
import type { WorkoutDetail } from "./queries";

const REST_SECONDS = 90;

interface SetState {
  id: string;
  set_number: number;
  weight: string; // as typed, in the member's unit
  reps: string;
  done: boolean;
  saving: boolean;
  /** Why the last save failed, shown under the row; null when saved. */
  error: string | null;
}

interface ExerciseState {
  exercise_id: string;
  position: number;
  name: string;
  bodyweight: boolean;
  sets: SetState[];
  /** Why the last "Add set" failed. */
  addError: string | null;
}

/** What was typed, as a number; empty (or a lone ".") means no value. */
const toNumber = (value: string) => {
  const n = value.trim() === "" ? NaN : Number(value);
  return Number.isFinite(n) ? n : null;
};
const formatClock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.max(0, seconds) % 60).padStart(2, "0")}`;

/** Ticking clock: elapsed workout time and rest countdown. */
function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/**
 * Rest countdown. Owns its own clock; mounting it (or changing its key)
 * starts a fresh rest, and it reports back when time is up or skipped.
 */
function RestTimer({ onDone }: { onDone: () => void }) {
  const [endsAt, setEndsAt] = useState(() => Date.now() + REST_SECONDS * 1000);
  const [left, setLeft] = useState(REST_SECONDS);

  useEffect(() => {
    const id = setInterval(() => {
      const remaining = Math.ceil((endsAt - Date.now()) / 1000);
      if (remaining <= 0) {
        navigator.vibrate?.([120, 60, 120]);
        onDone();
      } else {
        setLeft(remaining);
      }
    }, 250);
    return () => clearInterval(id);
  }, [endsAt, onDone]);

  return (
    <div
      role="timer"
      aria-label="Rest timer"
      className="fixed inset-x-0 bottom-[calc(max(env(safe-area-inset-bottom),1rem)+5rem)] z-40 mx-auto flex w-fit items-center gap-3 rounded-full bg-primary py-2 pr-2 pl-4 text-primary-foreground shadow-[0_8px_24px_-8px_rgb(0_0_0/0.4)] lg:bottom-8"
    >
      <Timer className="size-4" aria-hidden />
      <span className="font-semibold tabular-nums">{formatClock(left)}</span>
      <button
        type="button"
        onClick={() => {
          setEndsAt((t) => t + 15_000);
          setLeft((l) => l + 15);
        }}
        className="rounded-full px-2 py-1 text-xs font-semibold opacity-80 hover:opacity-100"
      >
        +15s
      </button>
      <button
        type="button"
        aria-label="Skip rest"
        onClick={onDone}
        className="grid size-8 place-items-center rounded-full bg-primary-foreground/15"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}

export function WorkoutSession({ workout, unit }: { workout: WorkoutDetail; unit: WeightUnit }) {
  const now = useNow();
  // Bumped each time a set is logged; 0 = no rest running. Used as RestTimer's key.
  const [restRun, setRestRun] = useState(0);
  const stopRest = useCallback(() => setRestRun(0), []);
  const [, startSaving] = useTransition();
  const [exercises, setExercises] = useState<ExerciseState[]>(() =>
    workout.exercises.map((e) => ({
      exercise_id: e.exercise_id,
      position: e.position,
      name: e.name,
      bodyweight: e.kind === "bodyweight_reps",
      sets: e.sets.map((s) => ({
        id: s.id,
        set_number: s.set_number,
        weight: s.weight_kg === null ? "" : String(toDisplayWeight(s.weight_kg, unit)),
        reps: s.reps === null ? "" : String(s.reps),
        done: s.completed,
        saving: false,
        error: null,
      })),
      addError: null,
    })),
  );
  // Exercises with an "Add set" in flight. A second tap before the first
  // returns would compute the same set number and collide in the database.
  const adding = useRef(new Set<number>());

  const elapsed = Math.floor((now - Date.parse(workout.started_at)) / 1000);
  const logged = exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);

  const patchSet = (ei: number, si: number, patch: Partial<SetState>) =>
    setExercises((prev) =>
      prev.map((e, i) =>
        i !== ei ? e : { ...e, sets: e.sets.map((s, j) => (j === si ? { ...s, ...patch } : s)) },
      ),
    );

  /** Persist a set; optimistic, with the row flagged if the save fails. */
  const save = (ei: number, si: number, done: boolean) => {
    const set = exercises[ei].sets[si];
    // Catch the one limit we know locally before anything moves: no tick,
    // no rest timer, just the message.
    const weight = toNumber(set.weight);
    if (done && weight !== null && toStoredKg(weight, unit) > MAX_WEIGHT_KG) {
      patchSet(ei, si, { error: `Weights go up to ${unit === "lb" ? "2,204 lb" : "1000 kg"}.` });
      return;
    }
    patchSet(ei, si, { done, saving: true, error: null });
    // Straight sets are the norm: carry this weight into later sets of the same
    // exercise that are still empty, so the next set is a single tap.
    if (done && set.weight !== "") {
      setExercises((prev) =>
        prev.map((e, i) =>
          i !== ei
            ? e
            : {
                ...e,
                sets: e.sets.map((s, j) =>
                  j > si && !s.done && s.weight === "" ? { ...s, weight: set.weight } : s,
                ),
              },
        ),
      );
    }
    if (done && !set.done) setRestRun((n) => n + 1);
    startSaving(async () => {
      const result = await logSet({
        setId: set.id,
        weight: toNumber(set.weight),
        reps: toNumber(set.reps),
        done,
        unit,
      });
      // A tick that didn't save shouldn't leave a rest running.
      if (!result.ok && done && !set.done) stopRest();
      patchSet(ei, si, {
        saving: false,
        error: result.ok ? null : result.message,
        ...(result.ok ? {} : { done: set.done }),
      });
    });
  };

  const addRow = (ei: number) => {
    const exercise = exercises[ei];
    const last = exercise.sets.at(-1);
    const nextNumber = (last?.set_number ?? 0) + 1;
    if (nextNumber > 20 || adding.current.has(ei)) return;
    adding.current.add(ei);
    startSaving(async () => {
      const weight = last ? toNumber(last.weight) : null;
      const result = await addSet({
        workoutId: workout.id,
        exerciseId: exercise.exercise_id,
        exercisePosition: exercise.position,
        setNumber: nextNumber,
        weightKg: weight === null ? null : toStoredKg(weight, unit),
        reps: last ? toNumber(last.reps) : null,
      }).finally(() => adding.current.delete(ei));
      if (!result.ok) {
        setExercises((prev) =>
          prev.map((e, i) => (i === ei ? { ...e, addError: result.message } : e)),
        );
        return;
      }
      setExercises((prev) =>
        prev.map((e, i) =>
          i !== ei
            ? e
            : {
                ...e,
                addError: null,
                sets: [
                  ...e.sets,
                  {
                    id: result.data.id,
                    set_number: nextNumber,
                    weight: last?.weight ?? "",
                    reps: last?.reps ?? "",
                    done: false,
                    saving: false,
                    error: null,
                  },
                ],
              },
        ),
      );
    });
  };

  return (
    <div className="space-y-4 px-4">
      <p className="flex items-center gap-3 text-sm text-muted-foreground tabular-nums">
        <span>{formatClock(elapsed)}</span>
        <span aria-hidden>·</span>
        <span>
          <span className="font-semibold text-foreground">{logged}</span> sets
        </span>
      </p>

      {exercises.map((exercise, ei) => (
        <section
          key={exercise.position}
          aria-label={exercise.name}
          className="rounded-2xl border bg-card"
        >
          <h2 className="px-4 pt-3.5 pb-2 font-semibold">{exercise.name}</h2>
          <div className="grid grid-cols-[2rem_1fr_1fr_2.75rem] items-center gap-x-2 px-3 pb-1 text-xs text-muted-foreground">
            <span className="text-center">Set</span>
            <span className="text-center">{exercise.bodyweight ? `+${unit}` : unit}</span>
            <span className="text-center">Reps</span>
            <span />
          </div>
          <ul>
            {exercise.sets.map((set, si) => (
              <li
                key={set.id}
                className={cn(
                  "grid grid-cols-[2rem_1fr_1fr_2.75rem] items-center gap-x-2 px-3 py-1.5 transition-colors",
                  set.done && "bg-secondary",
                )}
              >
                <span className="text-center text-sm font-semibold text-muted-foreground tabular-nums">
                  {set.set_number}
                </span>
                <input
                  aria-label={`Set ${set.set_number} weight in ${unit}`}
                  inputMode="decimal"
                  value={set.weight}
                  placeholder={exercise.bodyweight ? "BW" : "—"}
                  onChange={(e) =>
                    patchSet(ei, si, { weight: sanitizeWeightInput(e.target.value) })
                  }
                  onBlur={() => set.done && save(ei, si, true)}
                  className="h-11 w-full rounded-lg bg-transparent text-center text-lg font-semibold tabular-nums outline-none focus-visible:bg-background focus-visible:ring-2 focus-visible:ring-ring"
                />
                <input
                  aria-label={`Set ${set.set_number} reps`}
                  inputMode="numeric"
                  value={set.reps}
                  placeholder="—"
                  onChange={(e) => patchSet(ei, si, { reps: e.target.value.replace(/\D/g, "") })}
                  onBlur={() => set.done && save(ei, si, true)}
                  className="h-11 w-full rounded-lg bg-transparent text-center text-lg font-semibold tabular-nums outline-none focus-visible:bg-background focus-visible:ring-2 focus-visible:ring-ring"
                />
                <button
                  type="button"
                  aria-label={
                    set.done ? `Unlog set ${set.set_number}` : `Log set ${set.set_number}`
                  }
                  aria-pressed={set.done}
                  onClick={() => save(ei, si, !set.done)}
                  className={cn(
                    "grid size-11 place-items-center rounded-full border-2 transition-[background-color,border-color,transform] active:scale-90",
                    set.done
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border",
                    set.error && "border-destructive",
                  )}
                >
                  {set.saving ? (
                    <Spinner className="size-4" label="Saving" />
                  ) : (
                    <Check
                      className={cn("size-5", !set.done && "opacity-30")}
                      strokeWidth={3}
                      aria-hidden
                    />
                  )}
                </button>
                {set.error && (
                  <p role="alert" className="col-span-4 pt-1 text-center text-xs text-destructive">
                    {set.error}
                  </p>
                )}
              </li>
            ))}
          </ul>
          {exercise.addError && (
            <p role="alert" className="px-4 pt-1 text-center text-xs text-destructive">
              {exercise.addError}
            </p>
          )}
          <button
            type="button"
            onClick={() => addRow(ei)}
            className="flex h-11 w-full items-center justify-center gap-1.5 rounded-b-2xl text-sm font-semibold text-muted-foreground hover:text-foreground"
          >
            <Plus className="size-4" aria-hidden />
            Add set
          </button>
        </section>
      ))}

      <form action={finishWorkout.bind(null, workout.id)}>
        <SubmitButton
          pendingLabel="Finishing…"
          disabled={logged === 0}
          className="h-12 w-full rounded-full bg-primary text-[15px] font-semibold text-primary-foreground transition-transform active:scale-[0.98]"
        >
          Finish workout
        </SubmitButton>
      </form>
      <form
        action={discardWorkout.bind(null, workout.id)}
        onSubmit={(e) => {
          if (!confirm("Discard this workout? Logged sets will be deleted.")) e.preventDefault();
        }}
        className="pb-4 text-center"
      >
        <SubmitButton pendingLabel="Discarding…" className="text-sm font-semibold text-destructive">
          Discard
        </SubmitButton>
      </form>

      {restRun > 0 && <RestTimer key={restRun} onDone={stopRest} />}
    </div>
  );
}

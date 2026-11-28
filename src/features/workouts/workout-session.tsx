"use client";

import { Check, ChevronDown, ChevronUp, Plus, Timer, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { Spinner } from "@/components/ui/spinner";
import { SubmitButton } from "@/components/ui/submit-button";
import { suggestNext } from "@/features/progress/overload";
import { sanitizeWeightInput, toDisplayWeight, type WeightUnit } from "@/lib/units";
import { cn } from "@/lib/utils";

import { deleteWorkout, discardWorkout, finishWorkout, saveNotes, saveSets } from "./actions";
import { ExercisePicker } from "./exercise-picker";
import type { ExerciseOption, PreviousSet, WorkoutDetail } from "./queries";
import {
  MAX_EXERCISES,
  addSet,
  fromWorkout,
  moveBlock,
  rowError,
  shapeOf,
  tick,
  toSnapshot,
  type ExerciseBlock,
  type SetRow,
} from "./session-model";

const SAVE_DELAY_MS = 700;
const formatClock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.max(0, seconds) % 60).padStart(2, "0")}`;

/** Ticking clock for the elapsed time and the rest countdown. */
function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** A short two-tone chime (iOS has no vibration API, so sound matters there). */
function chime() {
  try {
    const ctx = new AudioContext();
    [880, 1320].forEach((freq, i) => {
      const start = ctx.currentTime + i * 0.18;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.2, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.17);
    });
    setTimeout(() => void ctx.close(), 600);
  } catch {
    // No audio (autoplay policy, old browser): vibration and the UI still work.
  }
}

/**
 * Rest countdown to a fixed end time, so it survives re-renders, tab switches
 * and reloads (the end time is kept per workout in localStorage).
 */
function RestTimer({
  endsAt,
  onExtend,
  onDone,
}: {
  endsAt: number;
  onExtend: () => void;
  onDone: () => void;
}) {
  const now = useNow(250);
  const left = Math.ceil((endsAt - now) / 1000);
  useEffect(() => {
    if (left > 0) return;
    navigator.vibrate?.([120, 60, 120]);
    chime();
    onDone();
  }, [left, onDone]);

  return (
    <div
      role="timer"
      aria-label="Rest timer"
      className="fixed inset-x-0 bottom-[calc(max(env(safe-area-inset-bottom),1rem)+5rem)] z-40 mx-auto flex w-fit items-center gap-3 rounded-full bg-primary py-2 pr-2 pl-4 text-primary-foreground shadow-[0_8px_24px_-8px_rgb(0_0_0/0.4)] lg:bottom-8"
    >
      <Timer className="size-4" aria-hidden />
      <span className="font-semibold tabular-nums">{formatClock(Math.max(0, left))}</span>
      <button
        type="button"
        onClick={onExtend}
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

function lastTime(previous: PreviousSet[], unit: WeightUnit): string | null {
  if (previous.length === 0) return null;
  return previous
    .map((p) => {
      const w = toDisplayWeight(p.weight_kg, unit);
      return w === null ? `${p.reps ?? "–"}` : `${w}×${p.reps ?? "–"}`;
    })
    .join(" · ");
}

type SaveState = "saved" | "saving" | "retrying";

const inputClass =
  "h-11 w-full rounded-lg bg-transparent text-center font-semibold tabular-nums outline-none focus-visible:bg-background focus-visible:ring-2 focus-visible:ring-ring";

/**
 * A workout as you log it, or (finished) as you correct it afterwards.
 *
 * Every change is applied on the device first and saved as a whole snapshot
 * shortly after (at once when a set is ticked). Set ids are made here, so a
 * save that is retried or repeated never duplicates a set, and a failed save
 * is retried with backoff until it lands.
 */
export function WorkoutSession({
  workout,
  unit,
  previous,
  targets,
  exercises: library,
  restSeconds,
  routineName,
}: {
  workout: WorkoutDetail;
  unit: WeightUnit;
  previous: Record<string, PreviousSet[]>;
  targets: Record<string, number>;
  exercises: ExerciseOption[];
  restSeconds: number;
  routineName: string | null;
}) {
  const finished = workout.ended_at !== null;
  const now = useNow();
  const [blocks, setBlocks] = useState<ExerciseBlock[]>(() =>
    fromWorkout(workout, unit, previous, targets),
  );
  const [initialShape] = useState(() => shapeOf(blocks));
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [notes, setNotes] = useState(workout.notes ?? "");

  // ---- Saving ------------------------------------------------------------
  const latest = useRef(blocks);
  const deleted = useRef(new Set<string>());
  const inFlight = useRef(false);
  const again = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const failures = useRef(0);
  // Retries and follow-up saves call the latest flush through this ref.
  const flushRef = useRef<() => Promise<void>>(async () => {});

  const flush = useCallback(async (): Promise<void> => {
    clearTimeout(timer.current);
    if (inFlight.current) {
      again.current = true;
      return;
    }
    inFlight.current = true;
    setSaveState("saving");
    const removed = [...deleted.current];
    const { sets } = toSnapshot(latest.current, unit);
    const result = await saveSets({
      workoutId: workout.id,
      sets,
      deleted: removed,
      finished,
    }).catch(() => ({
      ok: false as const,
      message: "offline",
    }));
    inFlight.current = false;
    if (result.ok) {
      removed.forEach((id) => deleted.current.delete(id));
      failures.current = 0;
      if (again.current) {
        // Changes arrived while this save was in flight: save them too.
        again.current = false;
        timer.current = setTimeout(() => void flushRef.current(), 0);
        return;
      }
      setSaveState("saved");
    } else {
      // Back off: 2s, 4s, 8s … up to 30s, and keep trying.
      failures.current += 1;
      setSaveState("retrying");
      timer.current = setTimeout(
        () => void flushRef.current(),
        Math.min(30_000, 1000 * 2 ** failures.current),
      );
    }
  }, [finished, unit, workout.id]);
  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  /** Apply a change on the device, then save it (now, or once typing settles). */
  const change = (next: (prev: ExerciseBlock[]) => ExerciseBlock[], immediately = false) => {
    const updated = next(latest.current);
    latest.current = updated;
    setBlocks(updated);
    setSaveState((s) => (s === "saved" ? "saving" : s));
    clearTimeout(timer.current);
    if (immediately) void flush();
    else timer.current = setTimeout(() => void flush(), SAVE_DELAY_MS);
  };

  // Warn before leaving with changes that haven't reached the server.
  useEffect(() => {
    if (saveState === "saved") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saveState]);

  useEffect(() => () => clearTimeout(timer.current), []);

  // ---- Notes (their own small save) -----------------------------------------
  const notesTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const editNotes = (value: string) => {
    setNotes(value);
    clearTimeout(notesTimer.current);
    notesTimer.current = setTimeout(() => void saveNotes(workout.id, value), 800);
  };

  // ---- Rest timer -------------------------------------------------------------
  const restKey = `cilogrm:rest:${workout.id}`;
  const [restEndsAt, setRestEndsAt] = useState<number | null>(null);
  useEffect(() => {
    try {
      const stored = Number(localStorage.getItem(restKey));
      // Restored once from storage after mount (not available during SSR).
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (stored > Date.now()) setRestEndsAt(stored);
    } catch {
      // Storage unavailable: the timer just won't survive a reload.
    }
  }, [restKey]);
  const setRest = useCallback(
    (endsAt: number | null) => {
      setRestEndsAt(endsAt);
      try {
        if (endsAt) localStorage.setItem(restKey, String(endsAt));
        else localStorage.removeItem(restKey);
      } catch {
        // See above.
      }
    },
    [restKey],
  );
  const stopRest = useCallback(() => setRest(null), [setRest]);
  const startRest = useCallback(
    (seconds: number) => setRest(Date.now() + seconds * 1000),
    [setRest],
  );

  // ---- Edits ------------------------------------------------------------------
  const errors = toSnapshot(blocks, unit).invalid;
  const patchRow = (bi: number, si: number, patch: Partial<SetRow>) =>
    change((prev) =>
      prev.map((b, i) =>
        i === bi ? { ...b, sets: b.sets.map((s, j) => (j === si ? { ...s, ...patch } : s)) } : b,
      ),
    );

  const toggle = (bi: number, si: number) => {
    const row = blocks[bi].sets[si];
    if (!row.done && rowError(row, unit)) return; // its message is already showing
    change((prev) => prev.map((b, i) => (i === bi ? tick(b, si, !row.done) : b)), true);
    if (!row.done && !finished) startRest(restSeconds);
  };

  const removeBlock = (bi: number) => {
    const block = blocks[bi];
    if (block.sets.some((s) => s.done) && !confirm(`Remove ${block.name} and its sets?`)) return;
    block.sets.forEach((s) => deleted.current.add(s.id));
    change((prev) => prev.filter((_, i) => i !== bi));
  };

  const removeSet = (bi: number, si: number) => {
    deleted.current.add(blocks[bi].sets[si].id);
    change((prev) =>
      prev.map((b, i) => (i === bi ? { ...b, sets: b.sets.filter((_, j) => j !== si) } : b)),
    );
  };

  const logged = blocks.reduce((n, b) => n + b.sets.filter((s) => s.done).length, 0);
  const elapsed = Math.floor((now - Date.parse(workout.started_at)) / 1000);
  const shapeChanged = shapeOf(blocks) !== initialShape;

  return (
    <div className="space-y-4 px-4">
      <p className="flex items-center gap-3 text-sm text-muted-foreground tabular-nums">
        {finished ? (
          <span>
            {new Date(workout.started_at).toLocaleDateString(undefined, {
              weekday: "short",
              day: "numeric",
              month: "short",
            })}
          </span>
        ) : (
          <span>{formatClock(elapsed)}</span>
        )}
        <span aria-hidden>·</span>
        <span>
          <span className="font-semibold text-foreground">{logged}</span> sets
        </span>
        <span className="ml-auto text-xs" role="status">
          {saveState === "saving"
            ? "Saving…"
            : saveState === "retrying"
              ? "Not saved yet, retrying"
              : "Saved"}
        </span>
      </p>

      {blocks.map((block, bi) => {
        const hint = lastTime(block.previous, unit);
        const suggestion = finished
          ? null
          : suggestNext(
              block.previous.map((p) => ({ weightKg: p.weight_kg, reps: p.reps })),
              block.targetReps,
              unit,
            );
        return (
          <section key={block.key} aria-label={block.name} className="rounded-2xl border bg-card">
            <div className="flex items-start gap-2 px-4 pt-3.5 pb-2">
              <div className="min-w-0 flex-1">
                <h2 className="font-semibold">{block.name}</h2>
                {hint && <p className="mt-0.5 text-xs text-muted-foreground">Last: {hint}</p>}
                {suggestion && (
                  <p className="mt-1 inline-flex rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold">
                    {suggestion.kind === "deload" ? "Deload to" : "Try"}{" "}
                    {toDisplayWeight(suggestion.weightKg, unit)} {unit} × {suggestion.reps}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 items-center">
                <button
                  type="button"
                  aria-label={`Move ${block.name} up`}
                  disabled={bi === 0}
                  onClick={() => change((prev) => moveBlock(prev, bi, -1))}
                  className="grid size-9 place-items-center rounded-full disabled:opacity-30"
                >
                  <ChevronUp className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label={`Move ${block.name} down`}
                  disabled={bi === blocks.length - 1}
                  onClick={() => change((prev) => moveBlock(prev, bi, 1))}
                  className="grid size-9 place-items-center rounded-full disabled:opacity-30"
                >
                  <ChevronDown className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${block.name}`}
                  onClick={() => removeBlock(bi)}
                  className="grid size-9 place-items-center rounded-full"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-[1.75rem_1fr_1fr_3rem_2.75rem] items-center gap-x-1.5 px-3 pb-1 text-xs text-muted-foreground">
              <span className="text-center">Set</span>
              <span className="text-center">{block.bodyweight ? `+${unit}` : unit}</span>
              <span className="text-center">Reps</span>
              <span className="text-center">RPE</span>
              <span />
            </div>
            <ul>
              {block.sets.map((row, si) => {
                const n = si + 1;
                const error = errors.get(row.id);
                return (
                  <li
                    key={row.id}
                    className={cn(
                      "grid grid-cols-[1.75rem_1fr_1fr_3rem_2.75rem] items-center gap-x-1.5 px-3 py-1.5 transition-colors",
                      row.done && "bg-secondary",
                    )}
                  >
                    <button
                      type="button"
                      aria-label={`Delete set ${n}`}
                      title="Delete set"
                      onClick={() => removeSet(bi, si)}
                      className="h-11 text-center text-sm font-semibold text-muted-foreground tabular-nums"
                    >
                      {n}
                    </button>
                    <input
                      aria-label={`Set ${n} weight in ${unit}`}
                      inputMode="decimal"
                      value={row.weight}
                      placeholder={block.bodyweight ? "BW" : "—"}
                      onChange={(e) =>
                        patchRow(bi, si, { weight: sanitizeWeightInput(e.target.value) })
                      }
                      className={cn(inputClass, "text-lg")}
                    />
                    <input
                      aria-label={`Set ${n} reps`}
                      inputMode="numeric"
                      value={row.reps}
                      placeholder="—"
                      onChange={(e) =>
                        patchRow(bi, si, { reps: e.target.value.replace(/\D/g, "").slice(0, 4) })
                      }
                      className={cn(inputClass, "text-lg")}
                    />
                    <input
                      aria-label={`Set ${n} RPE`}
                      inputMode="decimal"
                      value={row.rpe}
                      placeholder="–"
                      onChange={(e) =>
                        patchRow(bi, si, { rpe: sanitizeWeightInput(e.target.value).slice(0, 4) })
                      }
                      className={cn(inputClass, "text-sm")}
                    />
                    <button
                      type="button"
                      aria-label={row.done ? `Unlog set ${n}` : `Log set ${n}`}
                      aria-pressed={row.done}
                      onClick={() => toggle(bi, si)}
                      className={cn(
                        "grid size-11 place-items-center rounded-full border-2 transition-[background-color,border-color,transform] active:scale-90",
                        row.done
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border",
                        error && "border-destructive",
                      )}
                    >
                      <Check
                        className={cn("size-5", !row.done && "opacity-30")}
                        strokeWidth={3}
                        aria-hidden
                      />
                    </button>
                    {error && (
                      <p
                        role="alert"
                        className="col-span-5 pt-1 text-center text-xs text-destructive"
                      >
                        {error}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              onClick={() =>
                change((prev) =>
                  prev.map((b, i) => (i === bi ? addSet(b, crypto.randomUUID()) : b)),
                )
              }
              className="flex h-11 w-full items-center justify-center gap-1.5 rounded-b-2xl text-sm font-semibold text-muted-foreground hover:text-foreground"
            >
              <Plus className="size-4" aria-hidden />
              Add set
            </button>
          </section>
        );
      })}

      {blocks.length < MAX_EXERCISES && (
        <ExercisePicker
          exercises={library}
          exclude={blocks.map((b) => b.exercise_id)}
          onPick={(e) =>
            change((prev) => [
              ...prev,
              {
                key: crypto.randomUUID(),
                exercise_id: e.id,
                name: e.name,
                bodyweight: e.kind === "bodyweight_reps",
                previous: [],
                targetReps: 8,
                sets: [{ id: crypto.randomUUID(), weight: "", reps: "", rpe: "", done: false }],
              },
            ])
          }
        />
      )}

      <label className="block">
        <span className="mb-1 block text-sm font-semibold">Notes</span>
        <textarea
          value={notes}
          maxLength={1000}
          rows={2}
          onChange={(e) => editNotes(e.target.value)}
          placeholder="How did it feel?"
          className="w-full rounded-xl bg-secondary px-4 py-3 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>

      {finished ? (
        <div className="flex items-center justify-between gap-3 pb-4">
          <Link
            href="/profile"
            className="flex h-12 flex-1 items-center justify-center rounded-full bg-primary text-[15px] font-semibold text-primary-foreground"
          >
            {saveState === "saved" ? "Done" : <Spinner label="Saving" />}
          </Link>
          <form
            action={deleteWorkout.bind(null, workout.id)}
            onSubmit={(e) => {
              if (!confirm("Delete this workout? This can't be undone.")) e.preventDefault();
            }}
          >
            <SubmitButton
              pendingLabel="Deleting…"
              className="flex h-12 items-center gap-2 rounded-full px-4 text-sm font-semibold text-destructive"
            >
              <Trash2 className="size-4" aria-hidden />
              Delete
            </SubmitButton>
          </form>
        </div>
      ) : (
        <>
          <form
            action={async (formData) => {
              // The last edits reach the server before the workout is closed.
              await flush();
              await finishWorkout(workout.id, formData);
            }}
            className="space-y-3"
          >
            {workout.routine_id && routineName && shapeChanged && (
              <label className="flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm">
                <input type="checkbox" name="update_routine" className="size-5 accent-foreground" />
                <span>
                  Save changes to <span className="font-semibold">{routineName}</span>
                </span>
              </label>
            )}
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
              if (!confirm("Discard this workout? Logged sets will be deleted."))
                e.preventDefault();
            }}
            className="pb-4 text-center"
          >
            <SubmitButton
              pendingLabel="Discarding…"
              className="text-sm font-semibold text-destructive"
            >
              Discard
            </SubmitButton>
          </form>
        </>
      )}

      {restEndsAt && (
        <RestTimer
          endsAt={restEndsAt}
          onExtend={() => setRest(restEndsAt + 15_000)}
          onDone={stopRest}
        />
      )}
    </div>
  );
}

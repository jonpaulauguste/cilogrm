"use client";

import { ChevronDown, ChevronUp, Minus, Plus, X } from "lucide-react";
import { useState, useTransition } from "react";

import { Spinner } from "@/components/ui/spinner";

import { saveRoutine } from "./actions";
import { ExercisePicker } from "./exercise-picker";
import type { ExerciseOption } from "./queries";

interface Item {
  exercise_id: string;
  name: string;
  target_sets: number;
  target_reps: number;
}

interface RoutineEditorProps {
  routineId: string | null;
  initialName: string;
  initialItems: Item[];
  exercises: ExerciseOption[];
}

function Stepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center gap-1" role="group" aria-label={label}>
      <button
        type="button"
        aria-label={`Fewer ${label}`}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
        className="grid size-8 place-items-center rounded-full bg-secondary disabled:opacity-40"
      >
        <Minus className="size-3.5" aria-hidden />
      </button>
      <span className="w-7 text-center font-semibold tabular-nums" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        aria-label={`More ${label}`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
        className="grid size-8 place-items-center rounded-full bg-secondary disabled:opacity-40"
      >
        <Plus className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}

export function RoutineEditor({
  routineId,
  initialName,
  initialItems,
  exercises,
}: RoutineEditorProps) {
  const [name, setName] = useState(initialName);
  const [items, setItems] = useState<Item[]>(initialItems);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();

  const update = (index: number, patch: Partial<Item>) =>
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  const move = (index: number, by: -1 | 1) =>
    setItems((prev) => {
      const next = [...prev];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });
  const add = (e: { id: string; name: string }) =>
    setItems((prev) => [
      ...prev,
      { exercise_id: e.id, name: e.name, target_sets: 3, target_reps: 10 },
    ]);

  const save = () => {
    setError(null);
    startSaving(async () => {
      const result = await saveRoutine({
        id: routineId,
        name,
        items: items.map(({ exercise_id, target_sets, target_reps }) => ({
          exercise_id,
          target_sets,
          target_reps,
        })),
      });
      // On success the action redirects; we only get here on failure.
      if (result && !result.ok) setError(result.message);
    });
  };

  return (
    <div className="space-y-5 px-4">
      <div className="space-y-1.5">
        <label htmlFor="routine-name" className="text-sm font-semibold">
          Name
        </label>
        <input
          id="routine-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          placeholder="Push"
          className="h-12 w-full rounded-xl bg-secondary px-4 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      <ol className="space-y-2">
        {items.map((item, index) => (
          <li key={item.exercise_id} className="rounded-2xl border bg-card p-3">
            <div className="flex items-start justify-between gap-2">
              <span className="pt-1 font-semibold">{item.name}</span>
              <div className="flex shrink-0">
                <button
                  type="button"
                  aria-label={`Move ${item.name} up`}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                  className="grid size-8 place-items-center rounded-full disabled:opacity-30"
                >
                  <ChevronUp className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label={`Move ${item.name} down`}
                  disabled={index === items.length - 1}
                  onClick={() => move(index, 1)}
                  className="grid size-8 place-items-center rounded-full disabled:opacity-30"
                >
                  <ChevronDown className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${item.name}`}
                  onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))}
                  className="grid size-8 place-items-center rounded-full"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>
            </div>
            <div className="mt-2 flex items-center gap-4 text-sm text-muted-foreground">
              <Stepper
                label="sets"
                value={item.target_sets}
                min={1}
                max={10}
                onChange={(v) => update(index, { target_sets: v })}
              />
              <span aria-hidden>×</span>
              <Stepper
                label="reps"
                value={item.target_reps}
                min={1}
                max={100}
                onChange={(v) => update(index, { target_reps: v })}
              />
            </div>
          </li>
        ))}
      </ol>

      <ExercisePicker
        exercises={exercises}
        exclude={items.map((i) => i.exercise_id)}
        onPick={add}
      />

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={save}
        disabled={saving}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary text-[15px] font-semibold text-primary-foreground transition-transform active:scale-[0.98] disabled:opacity-60"
      >
        {saving && <Spinner />}
        {saving ? "Saving…" : "Save routine"}
      </button>
    </div>
  );
}

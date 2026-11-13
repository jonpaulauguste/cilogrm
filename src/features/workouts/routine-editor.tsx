"use client";

import { ChevronDown, ChevronUp, Minus, Plus, Search, X } from "lucide-react";
import { useMemo, useState, useTransition } from "react";

import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Spinner } from "@/components/ui/spinner";

import { createCustomExercise, saveRoutine } from "./actions";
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
  const [library, setLibrary] = useState(exercises);
  const [query, setQuery] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const [creating, startCreating] = useTransition();

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const chosen = new Set(items.map((i) => i.exercise_id));
    return library
      .filter((e) => !chosen.has(e.id) && (!q || e.name.toLowerCase().includes(q)))
      .slice(0, 60);
  }, [library, items, query]);
  const exactMatch = library.some((e) => e.name.toLowerCase() === query.trim().toLowerCase());

  const update = (index: number, patch: Partial<Item>) =>
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  const move = (index: number, by: -1 | 1) =>
    setItems((prev) => {
      const next = [...prev];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });
  const add = (e: { id: string; name: string }) => {
    setItems((prev) => [
      ...prev,
      { exercise_id: e.id, name: e.name, target_sets: 3, target_reps: 10 },
    ]);
    setQuery("");
    setPickerOpen(false);
  };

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

  const createCustom = () => {
    setError(null);
    startCreating(async () => {
      const result = await createCustomExercise(query);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setLibrary((prev) => [
        ...prev,
        { ...result.exercise, muscle_group: "other", kind: "weight_reps", custom: true },
      ]);
      add(result.exercise);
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

      <Drawer
        // Vaul's keyboard repositioning fights the fixed 85vh sheet on iOS: the sheet jumps
        // when the keyboard opens, so taps/keystrokes land on the page behind it.
        repositionInputs={false}
        open={pickerOpen}
        onOpenChange={(next) => {
          // The drawer hides the page from assistive tech; release focus first.
          if (next && document.activeElement instanceof HTMLElement) document.activeElement.blur();
          setPickerOpen(next);
        }}
      >
        <DrawerTrigger asChild>
          <button
            type="button"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-dashed text-sm font-semibold"
          >
            <Plus className="size-4" aria-hidden />
            Add exercise
          </button>
        </DrawerTrigger>
        <DrawerContent className="h-[85vh] sm:mx-auto sm:max-w-lg">
          <DrawerTitle className="sr-only">Add exercise</DrawerTitle>
          <DrawerDescription className="sr-only">Search the exercise library</DrawerDescription>
          <form
            className="relative px-4 pt-4"
            onSubmit={(e) => {
              // Lets the mobile keyboard's "Go"/Enter key pick or create without a second tap.
              e.preventDefault();
              if (creating || !query.trim()) return;
              if (!exactMatch) createCustom();
              else if (results[0]) add(results[0]);
            }}
          >
            <Search
              className="pointer-events-none absolute top-1/2 left-7 mt-2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <input
              type="search"
              enterKeyHint="go"
              autoComplete="off"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search exercises"
              aria-label="Search exercises"
              className="h-11 w-full rounded-xl bg-secondary pr-3 pl-9 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </form>
          {error && pickerOpen && (
            <p role="alert" className="px-5 pt-2 text-sm text-destructive">
              {error}
            </p>
          )}
          <ul className="mt-2 flex-1 overflow-y-auto px-2 pb-[max(env(safe-area-inset-bottom),1rem)]">
            {query.trim() && !exactMatch && (
              <li>
                <button
                  type="button"
                  // Keep focus in the input so the keyboard doesn't collapse mid-tap and
                  // shift the button out from under the finger.
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={createCustom}
                  disabled={creating}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-secondary"
                >
                  {creating ? <Spinner /> : <Plus className="size-4" aria-hidden />}
                  <span>
                    Create <span className="font-semibold">“{query.trim()}”</span>
                  </span>
                </button>
              </li>
            )}
            {results.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => add(e)}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-3 text-left hover:bg-secondary"
                >
                  <span>{e.name}</span>
                  <span className="text-xs text-muted-foreground capitalize">
                    {e.custom ? "custom" : e.muscle_group.replace("_", " ")}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </DrawerContent>
      </Drawer>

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

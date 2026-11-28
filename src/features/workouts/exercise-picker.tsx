"use client";

import { Plus, Search } from "lucide-react";
import { useMemo, useState, useTransition, type ReactNode } from "react";

import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Spinner } from "@/components/ui/spinner";

import { createCustomExercise } from "./actions";
import type { ExerciseOption } from "./queries";

/**
 * Bottom sheet for choosing an exercise from the library (or creating a custom
 * one). Shared by the routine editor and the live workout.
 */
export function ExercisePicker({
  exercises,
  exclude,
  onPick,
  trigger,
}: {
  exercises: ExerciseOption[];
  /** Exercise ids already chosen; hidden from the results. */
  exclude: Iterable<string>;
  onPick: (exercise: ExerciseOption) => void;
  /** The button that opens the sheet. */
  trigger?: ReactNode;
}) {
  const [library, setLibrary] = useState(exercises);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [creating, startCreating] = useTransition();

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const chosen = new Set(exclude);
    return library
      .filter((e) => !chosen.has(e.id) && (!q || e.name.toLowerCase().includes(q)))
      .slice(0, 60);
  }, [library, exclude, query]);
  const exactMatch = library.some((e) => e.name.toLowerCase() === query.trim().toLowerCase());

  const pick = (e: ExerciseOption) => {
    onPick(e);
    setQuery("");
    setOpen(false);
  };

  const createCustom = () => {
    setError(null);
    startCreating(async () => {
      const result = await createCustomExercise(query);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      const created: ExerciseOption = {
        ...result.data,
        muscle_group: "other",
        kind: "weight_reps",
        custom: true,
      };
      setLibrary((prev) => [...prev, created]);
      pick(created);
    });
  };

  return (
    <Drawer
      // Vaul's keyboard repositioning fights the fixed 85vh sheet on iOS: the sheet jumps
      // when the keyboard opens, so taps/keystrokes land on the page behind it.
      repositionInputs={false}
      open={open}
      onOpenChange={(next) => {
        // The drawer hides the page from assistive tech; release focus first.
        if (next && document.activeElement instanceof HTMLElement) document.activeElement.blur();
        setOpen(next);
      }}
    >
      <DrawerTrigger asChild>
        {trigger ?? (
          <button
            type="button"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-dashed text-sm font-semibold"
          >
            <Plus className="size-4" aria-hidden />
            Add exercise
          </button>
        )}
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
            else if (results[0]) pick(results[0]);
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
        {error && (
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
                onClick={() => pick(e)}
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
  );
}

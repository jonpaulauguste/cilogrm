"use client";

import { Copy, Plus } from "lucide-react";
import dynamic from "next/dynamic";
import { useState, useTransition } from "react";

import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { Spinner } from "@/components/ui/spinner";

import { copyPreviousDay, deleteEntry, logFood, updateEntry } from "./actions";
import { AmountForm } from "./amount-form";
import { sumEntries } from "./macros";
import { MEALS, type Food, type FoodLogEntry, type Meal, type RecentFood } from "./types";

/*
 * The drawer's screens load on first open, not with the page: most visits to
 * the food log only read the day, and the AI estimator (camera, image
 * resizing) is the heaviest part of the nutrition bundle.
 */
const DrawerLoading = () => (
  <div className="grid flex-1 place-items-center py-16">
    <Spinner className="size-5" />
  </div>
);
const FoodSearch = dynamic(() => import("./food-search").then((m) => m.FoodSearch), {
  loading: DrawerLoading,
});
const MealEstimator = dynamic(() => import("./meal-estimator").then((m) => m.MealEstimator), {
  loading: DrawerLoading,
});
const CustomFoodForm = dynamic(() => import("./custom-food-form").then((m) => m.CustomFoodForm), {
  loading: DrawerLoading,
});

const fmt = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });

type View =
  | { kind: "search" }
  | { kind: "create"; name: string }
  | { kind: "describe"; text: string }
  | { kind: "add"; food: Food; grams: number }
  | { kind: "edit"; entry: FoodLogEntry };

interface FoodLoggerProps {
  date: string;
  entries: FoodLogEntry[];
  recents: RecentFood[];
  customFoods: Food[];
  /** Whether the member has opted in to AI meal estimates. */
  aiEnabled: boolean;
}

/** The day's meals, with one bottom drawer for searching, adding and editing. */
export function FoodLogger({ date, entries, recents, customFoods, aiEnabled }: FoodLoggerProps) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>({ kind: "search" });
  const [meal, setMeal] = useState<Meal>("breakfast");
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [copying, startCopying] = useTransition();
  const [copyError, setCopyError] = useState<string | null>(null);

  const openWith = (next: View, forMeal?: Meal) => {
    // The drawer hides the page from assistive tech; release focus first.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    if (forMeal) setMeal(forMeal);
    if (next.kind === "search") setQuery("");
    setError(null);
    setView(next);
    setOpen(true);
  };

  const run = (action: () => Promise<{ ok: boolean; message?: string }>) => {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result.ok) setOpen(false);
      else setError(result.message ?? "Something went wrong.");
    });
  };

  const byMeal = MEALS.map((m) => ({ meal: m, items: entries.filter((e) => e.meal === m) }));

  return (
    <>
      <div className="mt-4 space-y-3 px-4">
        {byMeal.map(({ meal: m, items }) => {
          const total = sumEntries(items);
          return (
            <section key={m} aria-labelledby={`meal-${m}`} className="rounded-2xl border">
              <header className="flex items-center justify-between py-1 pr-1 pl-4">
                <h2 id={`meal-${m}`} className="font-semibold">
                  <span className="capitalize">{m}</span>
                  {items.length > 0 && (
                    <span className="font-normal text-muted-foreground tabular-nums">
                      {" "}
                      · {fmt.format(total.kcal)} kcal
                    </span>
                  )}
                </h2>
                <button
                  type="button"
                  aria-label={`Add to ${m}`}
                  onClick={() => openWith({ kind: "search" }, m)}
                  className="grid size-10 place-items-center rounded-full hover:bg-secondary"
                >
                  <Plus className="size-5" aria-hidden />
                </button>
              </header>
              {items.length > 0 && (
                <ul className="divide-y border-t">
                  {items.map((entry) => (
                    <li key={entry.id}>
                      <button
                        type="button"
                        onClick={() => openWith({ kind: "edit", entry }, entry.meal)}
                        className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-secondary/60"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium">{entry.name}</span>
                          <span className="block text-xs text-muted-foreground tabular-nums">
                            {fmt.format(entry.quantity_g)} g · P {fmt.format(entry.protein_g)} · C{" "}
                            {fmt.format(entry.carbs_g)} · F {fmt.format(entry.fat_g)}
                          </span>
                        </span>
                        <span className="shrink-0 text-sm font-semibold tabular-nums">
                          {fmt.format(entry.kcal)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}

        {entries.length === 0 && (
          <div className="pt-2 text-center">
            <button
              type="button"
              disabled={copying}
              onClick={() =>
                startCopying(async () => {
                  setCopyError(null);
                  const result = await copyPreviousDay(date);
                  if (!result.ok) setCopyError(result.message);
                  else if (result.data.copied === 0) setCopyError("Nothing logged the day before.");
                })
              }
              className="inline-flex h-10 items-center gap-2 rounded-full bg-secondary px-4 text-sm font-semibold disabled:opacity-60"
            >
              {copying ? <Spinner /> : <Copy className="size-4" aria-hidden />}
              Copy previous day
            </button>
            {copyError && (
              <p role="status" className="mt-2 text-sm text-muted-foreground">
                {copyError}
              </p>
            )}
          </div>
        )}
      </div>

      <Drawer
        open={open}
        onOpenChange={setOpen}
        // See the routine editor: vaul's input repositioning shifts this tall
        // sheet under the iOS keyboard and taps land on the page behind it.
        repositionInputs={false}
      >
        <DrawerContent className="h-[85dvh] sm:mx-auto sm:max-w-lg">
          <DrawerTitle className="sr-only">
            {view.kind === "edit"
              ? "Edit entry"
              : view.kind === "create"
                ? "New food"
                : view.kind === "describe"
                  ? "Describe or snap a meal"
                  : "Add food"}
          </DrawerTitle>
          <DrawerDescription className="sr-only">Log food for {meal}</DrawerDescription>

          {view.kind === "search" && (
            <FoodSearch
              recents={recents}
              customFoods={customFoods}
              query={query}
              onQueryChange={setQuery}
              onPick={(food, grams) => {
                setError(null);
                setView({ kind: "add", food, grams: grams ?? food.serving_g ?? 100 });
              }}
              onCreate={(name) => setView({ kind: "create", name })}
              onDescribe={(text) => setView({ kind: "describe", text })}
            />
          )}

          {view.kind === "describe" && (
            <MealEstimator
              date={date}
              meal={meal}
              enabled={aiEnabled}
              initialText={view.text}
              onBack={() => setView({ kind: "search" })}
              onLogged={() => setOpen(false)}
            />
          )}

          {view.kind === "create" && (
            <CustomFoodForm
              initialName={view.name}
              onBack={() => setView({ kind: "search" })}
              onCreated={(food) => setView({ kind: "add", food, grams: food.serving_g ?? 100 })}
            />
          )}

          {view.kind === "add" && (
            <AmountForm
              key={`add:${view.food.external_id ?? view.food.custom_food_id}`}
              food={view.food}
              initialGrams={view.grams}
              meal={meal}
              submitLabel="Add"
              pending={pending}
              error={error}
              onBack={() => {
                setError(null);
                setView({ kind: "search" });
              }}
              onSubmit={(quantity_g, chosenMeal, serving) =>
                run(() =>
                  logFood({
                    date,
                    meal: chosenMeal,
                    quantity_g,
                    // Remember the serving it was measured in, so Recent
                    // offers "2 × 1 large" next time rather than "100 g".
                    food: serving
                      ? { ...view.food, serving_g: serving.g, serving_label: serving.label }
                      : view.food,
                  }),
                )
              }
            />
          )}

          {view.kind === "edit" && (
            <AmountForm
              key={`edit:${view.entry.id}`}
              food={view.entry}
              initialGrams={view.entry.quantity_g}
              meal={view.entry.meal}
              submitLabel="Save"
              pending={pending}
              error={error}
              onSubmit={(quantity_g, chosenMeal) =>
                run(() => updateEntry({ id: view.entry.id, meal: chosenMeal, quantity_g }))
              }
              onDelete={() => run(() => deleteEntry(view.entry.id))}
            />
          )}
        </DrawerContent>
      </Drawer>
    </>
  );
}

"use client";

import { ChevronLeft } from "lucide-react";
import { useState } from "react";

import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

import { macrosFor } from "./macros";
import { MEALS, type Food, type Meal, type Serving } from "./types";

const fmt = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });

/** Every way this food can be measured, natural portions first. */
export function servingsOf(food: Food): Serving[] {
  if (food.servings?.length) return food.servings;
  if (food.serving_g) {
    return [
      { label: food.serving_label ?? `${fmt.format(food.serving_g)} g serving`, g: food.serving_g },
    ];
  }
  return [];
}

const PREVIEW = [
  { key: "kcal", label: "kcal", dot: "bg-macro-kcal" },
  { key: "protein", label: "protein", dot: "bg-macro-protein" },
  { key: "carbs", label: "carbs", dot: "bg-macro-carbs" },
  { key: "fat", label: "fat", dot: "bg-macro-fat" },
] as const;

interface AmountFormProps {
  food: Food;
  initialGrams: number;
  meal: Meal;
  submitLabel: string;
  pending: boolean;
  error: string | null;
  /** grams, meal, and the serving it was measured in (null = grams). */
  onSubmit: (grams: number, meal: Meal, serving: Serving | null) => void;
  onBack?: () => void;
  onDelete?: () => void;
}

/**
 * How much, and which meal. Measure in any of the food's servings ("1 large",
 * "1 slice") or grams; the macros preview updates as you type.
 */
export function AmountForm({
  food,
  initialGrams,
  meal: initialMeal,
  submitLabel,
  pending,
  error,
  onSubmit,
  onBack,
  onDelete,
}: AmountFormProps) {
  const servings = servingsOf(food);
  // Start in the first serving that divides the amount evenly (e.g. 100 g of
  // eggs = 2 × "1 large"), otherwise grams. -1 means grams.
  const start = servings.findIndex((s) =>
    Number.isInteger(Math.round((initialGrams / s.g) * 100) / 100),
  );
  const [unit, setUnit] = useState(start);
  const [amount, setAmount] = useState(
    String(start >= 0 ? Math.round((initialGrams / servings[start].g) * 100) / 100 : initialGrams),
  );
  const [meal, setMeal] = useState<Meal>(initialMeal);

  const value = Number(amount.replace(",", "."));
  const serving = unit >= 0 ? servings[unit] : null;
  const grams = serving ? value * serving.g : value;
  const valid = Number.isFinite(grams) && grams >= 0.1 && grams <= 5000;
  const macros = macrosFor(food, valid ? grams : 0);

  const switchUnit = (next: number) => {
    if (next === unit) return;
    // Keep the same quantity of food when changing units.
    if (valid) {
      const converted = next >= 0 ? grams / servings[next].g : grams;
      setAmount(String(Math.round(converted * 100) / 100));
    }
    setUnit(next);
  };

  const units = [
    ...servings.map((s, i) => ({ index: i, label: s.label })),
    { index: -1, label: "grams" },
  ];

  return (
    <form
      className="flex flex-1 flex-col px-4 pt-3 pb-[max(env(safe-area-inset-bottom),1rem)]"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && !pending) onSubmit(Math.round(grams * 10) / 10, meal, serving);
      }}
    >
      <div className="flex items-start gap-1">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to search"
            className="-ml-2 grid size-9 shrink-0 place-items-center rounded-full hover:bg-secondary"
          >
            <ChevronLeft className="size-6" strokeWidth={1.75} aria-hidden />
          </button>
        )}
        <div className="min-w-0 pt-1">
          <h2 className="text-lg leading-tight font-bold tracking-tight">{food.name}</h2>
          {food.brand && <p className="text-sm text-muted-foreground">{food.brand}</p>}
        </div>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <label htmlFor="amount" className="sr-only">
          Amount
        </label>
        <input
          id="amount"
          inputMode="decimal"
          enterKeyHint="done"
          autoComplete="off"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          aria-invalid={!valid}
          className="h-12 w-24 shrink-0 rounded-xl bg-secondary text-center text-xl font-bold tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <span className="min-w-0 truncate text-muted-foreground">
          {serving ? `× ${serving.label}` : "grams"}
          {serving && valid && <span className="tabular-nums"> · {fmt.format(grams)} g</span>}
        </span>
      </div>

      {units.length > 1 && (
        <div
          role="group"
          aria-label="Measure in"
          className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1"
        >
          {units.map(({ index, label }) => (
            <button
              key={index}
              type="button"
              aria-pressed={unit === index}
              onClick={() => switchUnit(index)}
              className={cn(
                "h-9 shrink-0 rounded-full px-3.5 text-sm transition-colors duration-200",
                unit === index
                  ? "bg-primary font-semibold text-primary-foreground"
                  : "bg-secondary",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <dl className="mt-4 grid grid-cols-4 rounded-2xl border py-3 text-center">
        {PREVIEW.map(({ key, label, dot }) => (
          <div key={key} className="flex flex-col-reverse">
            <dt className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
              <span aria-hidden className={`size-1.5 rounded-full ${dot}`} />
              {label}
            </dt>
            <dd className="text-lg font-bold tabular-nums">
              {fmt.format(key === "kcal" ? Math.round(macros.kcal) : macros[key])}
            </dd>
          </div>
        ))}
      </dl>

      <fieldset className="mt-4">
        <legend className="sr-only">Meal</legend>
        <div className="flex gap-2 overflow-x-auto">
          {MEALS.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={meal === m}
              onClick={() => setMeal(m)}
              className={cn(
                "h-9 shrink-0 rounded-full px-4 text-sm font-semibold capitalize transition-colors duration-200",
                meal === m ? "bg-primary text-primary-foreground" : "bg-secondary",
              )}
            >
              {m}
            </button>
          ))}
        </div>
      </fieldset>

      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="mt-auto flex gap-2 pt-6">
        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            disabled={pending}
            className="h-12 rounded-full bg-secondary px-5 text-[15px] font-semibold disabled:opacity-60"
          >
            Delete
          </button>
        )}
        <button
          type="submit"
          disabled={!valid || pending}
          className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-primary text-[15px] font-semibold text-primary-foreground transition-transform active:scale-[0.98] disabled:opacity-60"
        >
          {pending && <Spinner />}
          {submitLabel}
        </button>
      </div>
    </form>
  );
}

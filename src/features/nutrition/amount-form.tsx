"use client";

import { cn } from "cn";
import { useState } from "react";

import { Spinner } from "@/components/ui/spinner";

import { macrosFor } from "./macros";
import { MEALS, type Food, type Meal } from "./types";

const fmt = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });

interface AmountFormProps {
  food: Food;
  initialGrams: number;
  meal: Meal;
  submitLabel: string;
  pending: boolean;
  error: string | null;
  onSubmit: (grams: number, meal: Meal) => void;
  onDelete?: () => void;
}

/**
 * How much, and which meal. Amount is in grams or servings (when the food has
 * a serving size); the macros preview updates as you type.
 */
export function AmountForm({
  food,
  initialGrams,
  meal: initialMeal,
  submitLabel,
  pending,
  error,
  onSubmit,
  onDelete,
}: AmountFormProps) {
  const serving = food.serving_g;
  // Start in servings when the amount is a whole number of servings.
  const startInServings = serving !== null && Number.isInteger(initialGrams / serving);
  const [unit, setUnit] = useState<"g" | "serving">(startInServings ? "serving" : "g");
  const [amount, setAmount] = useState(
    String(startInServings && serving ? initialGrams / serving : initialGrams),
  );
  const [meal, setMeal] = useState<Meal>(initialMeal);

  const value = Number(amount.replace(",", "."));
  const grams = unit === "serving" && serving ? value * serving : value;
  const valid = Number.isFinite(grams) && grams >= 0.1 && grams <= 5000;
  const macros = macrosFor(food, valid ? grams : 0);

  const switchUnit = (next: "g" | "serving") => {
    if (next === unit || !serving) return;
    // Keep the same quantity of food when flipping units.
    if (valid) {
      const converted = next === "g" ? grams : grams / serving;
      setAmount(String(Math.round(converted * 10) / 10));
    }
    setUnit(next);
  };

  return (
    <form
      className="flex flex-1 flex-col px-4 pt-4 pb-[max(env(safe-area-inset-bottom),1rem)]"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && !pending) onSubmit(Math.round(grams * 10) / 10, meal);
      }}
    >
      <h2 className="text-lg leading-tight font-bold tracking-tight">{food.name}</h2>
      {food.brand && <p className="text-sm text-muted-foreground">{food.brand}</p>}

      <div className="mt-4 flex items-center gap-2">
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
          className="h-12 w-28 rounded-xl bg-secondary text-center text-xl font-bold tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        {serving ? (
          <div role="group" aria-label="Unit" className="flex flex-1 rounded-xl bg-secondary p-1">
            {(["serving", "g"] as const).map((u) => (
              <button
                key={u}
                type="button"
                aria-pressed={unit === u}
                onClick={() => switchUnit(u)}
                className={cn(
                  "h-10 flex-1 truncate rounded-lg px-2 text-sm",
                  unit === u
                    ? "bg-raised font-semibold shadow-[0_1px_3px_rgb(0_0_0/0.12)]"
                    : "text-muted-foreground",
                )}
              >
                {u === "g" ? "grams" : (food.serving_label ?? `${fmt.format(serving)} g serving`)}
              </button>
            ))}
          </div>
        ) : (
          <span className="text-muted-foreground">grams</span>
        )}
      </div>

      <dl className="mt-4 grid grid-cols-4 rounded-2xl border py-3 text-center">
        {[
          { label: "kcal", value: Math.round(macros.kcal) },
          { label: "protein", value: macros.protein },
          { label: "carbs", value: macros.carbs },
          { label: "fat", value: macros.fat },
        ].map(({ label, value }) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-lg font-bold tabular-nums">{fmt.format(value)}</dd>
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
                "h-9 shrink-0 rounded-full px-4 text-sm font-semibold capitalize",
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

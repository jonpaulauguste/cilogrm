"use client";

import { ChevronLeft } from "lucide-react";
import { useState, useTransition } from "react";

import { Spinner } from "@/components/ui/spinner";

import { createCustomFood } from "./actions";
import type { Food } from "./types";

const FIELDS = [
  { name: "kcal", label: "Calories", unit: "kcal" },
  { name: "protein", label: "Protein", unit: "g" },
  { name: "carbs", label: "Carbs", unit: "g" },
  { name: "fat", label: "Fat", unit: "g" },
] as const;

const inputClass =
  "h-11 w-full rounded-xl bg-secondary px-3 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring";

/** A food that isn't in the database: enter it as printed on the label (per serving). */
export function CustomFoodForm({
  initialName,
  onCreated,
  onBack,
}: {
  initialName: string;
  onCreated: (food: Food) => void;
  onBack: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 pt-4 pb-[max(env(safe-area-inset-bottom),1rem)]"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const number = (key: string) => Number(String(data.get(key) ?? "").replace(",", "."));
        setError(null);
        startTransition(async () => {
          const result = await createCustomFood({
            name: String(data.get("name") ?? ""),
            brand: String(data.get("brand") ?? ""),
            serving_label: String(data.get("serving_label") ?? ""),
            serving_g: number("serving_g"),
            kcal: number("kcal"),
            protein: number("protein"),
            carbs: number("carbs"),
            fat: number("fat"),
          });
          if (result.ok) onCreated(result.data);
          else setError(result.message);
        });
      }}
    >
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to search"
          className="-ml-2 grid size-9 place-items-center rounded-full hover:bg-secondary"
        >
          <ChevronLeft className="size-6" strokeWidth={1.75} aria-hidden />
        </button>
        <h2 className="text-lg font-bold tracking-tight">New food</h2>
      </div>
      <input
        name="name"
        defaultValue={initialName}
        required
        maxLength={80}
        placeholder="Name"
        aria-label="Name"
        className={inputClass}
      />
      <input
        name="brand"
        maxLength={60}
        placeholder="Brand (optional)"
        aria-label="Brand"
        className={inputClass}
      />

      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm">
          <span className="mb-1 block text-muted-foreground">Serving (g)</span>
          <input
            name="serving_g"
            inputMode="decimal"
            required
            placeholder="100"
            className={inputClass}
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-muted-foreground">Called</span>
          <input name="serving_label" maxLength={40} placeholder="1 bar" className={inputClass} />
        </label>
      </div>

      <p className="pt-1 text-xs text-muted-foreground">Per serving</p>
      <div className="grid grid-cols-2 gap-3">
        {FIELDS.map(({ name, label, unit }) => (
          <label key={name} className="text-sm">
            <span className="mb-1 block text-muted-foreground">
              {label} ({unit})
            </span>
            <input
              name={name}
              inputMode="decimal"
              required
              placeholder="0"
              className={inputClass}
            />
          </label>
        ))}
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="mt-auto flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-primary text-[15px] font-semibold text-primary-foreground transition-transform active:scale-[0.98] disabled:opacity-60"
      >
        {pending && <Spinner />}
        Save food
      </button>
    </form>
  );
}

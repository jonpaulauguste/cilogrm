"use client";

import { useActionState } from "react";

import { SubmitButton } from "@/components/ui/submit-button";
import { setTargets } from "@/features/nutrition/actions";
import type { ActionResult } from "@/lib/actions";

interface Targets {
  kcal_target: number | null;
  protein_target_g: number | null;
  carbs_target_g: number | null;
  fat_target_g: number | null;
}

const FIELDS = [
  { name: "kcal_target", label: "Calories", unit: "kcal", max: 10000 },
  { name: "protein_target_g", label: "Protein", unit: "g", max: 1000 },
  { name: "carbs_target_g", label: "Carbs", unit: "g", max: 2000 },
  { name: "fat_target_g", label: "Fat", unit: "g", max: 1000 },
] as const;

/** Daily calorie and macro targets. Leave a field empty for no target. */
export function TargetsForm({ targets }: { targets: Targets }) {
  // `saved` distinguishes "just saved" from the initial (also ok) state.
  const [state, action] = useActionState<ActionResult & { saved?: boolean }, FormData>(
    async (prev, formData) => ({ ...(await setTargets(prev, formData)), saved: true }),
    { ok: true },
  );

  return (
    <form action={action} className="rounded-2xl bg-secondary p-4">
      <div className="grid grid-cols-2 gap-3">
        {FIELDS.map(({ name, label, unit, max }) => (
          <label key={name} className="text-sm">
            <span className="mb-1 block text-muted-foreground">
              {label} ({unit})
            </span>
            <input
              name={name}
              type="number"
              inputMode="numeric"
              min={name === "kcal_target" ? 800 : 0}
              max={max}
              step={1}
              defaultValue={targets[name] ?? ""}
              placeholder="–"
              className="h-11 w-full rounded-xl bg-background px-3 text-base font-semibold tabular-nums outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
        ))}
      </div>
      {!state.ok ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {state.message}
        </p>
      ) : (
        state.saved && (
          <p role="status" className="mt-3 text-sm text-muted-foreground">
            Saved
          </p>
        )
      )}
      <SubmitButton
        pendingLabel="Saving…"
        className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground"
      >
        Save targets
      </SubmitButton>
    </form>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { SlidingSegments } from "@/components/ui/sliding-segments";
import { Spinner } from "@/components/ui/spinner";
import { toDisplayWeight, toStoredKg, type WeightUnit } from "@/lib/units";
import { cn } from "@/lib/utils";

import { saveBodyStats } from "./actions";
import type { SavedBodyStats } from "./queries";
import {
  ACTIVITY,
  GOALS,
  ageFrom,
  cmFromFeetInches,
  feetInchesFromCm,
  suggestTargets,
  type ActivityLevel,
  type Goal,
  type Sex,
} from "./tdee";

const fmt = new Intl.NumberFormat("en");
const inputClass =
  "h-11 w-full rounded-xl bg-secondary px-3 text-base font-semibold tabular-nums outline-none placeholder:font-normal placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring";

const num = (s: string) => Number(s.replace(",", "."));

/**
 * TDEE calculator. Imperial members enter ft/in and lb; everything is stored
 * as cm / kg. Results update live; nothing is saved until "Use these targets".
 */
export function TdeeCalculator({
  unit,
  saved,
}: {
  unit: WeightUnit;
  saved: SavedBodyStats | null;
}) {
  const router = useRouter();
  const imperial = unit === "lb";
  const ft = saved ? feetInchesFromCm(saved.height_cm) : null;

  const [cm, setCm] = useState(saved ? String(saved.height_cm) : "");
  const [feet, setFeet] = useState(ft ? String(ft.feet) : "");
  const [inches, setInches] = useState(ft ? String(ft.inches) : "");
  const [weight, setWeight] = useState(
    saved ? String(Math.round((toDisplayWeight(saved.weight_kg, unit) ?? 0) * 10) / 10) : "",
  );
  const [age, setAge] = useState(saved ? String(ageFrom(saved.birth_year)) : "");
  const [sex, setSex] = useState<Sex>(saved?.sex ?? "unspecified");
  const [activity, setActivity] = useState<ActivityLevel>(saved?.activity ?? "moderate");
  const [goal, setGoal] = useState<Goal>(saved?.goal ?? "maintain");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const heightCm = imperial ? cmFromFeetInches(num(feet || "0"), num(inches || "0")) : num(cm);
  const weightKg = weight ? toStoredKg(num(weight), unit) : NaN;
  const ageYears = num(age);
  const ready =
    heightCm >= 100 &&
    heightCm <= 250 &&
    weightKg >= 30 &&
    weightKg <= 300 &&
    ageYears >= 13 &&
    ageYears <= 110;
  const result = ready
    ? suggestTargets({ heightCm, weightKg, age: ageYears, sex, activity, goal })
    : null;

  const save = () => {
    if (!result) return;
    setError(null);
    startTransition(async () => {
      const response = await saveBodyStats({
        height_cm: Math.round(heightCm * 10) / 10,
        weight_kg: Math.round(weightKg * 100) / 100,
        birth_year: new Date().getUTCFullYear() - Math.round(ageYears),
        sex,
        activity,
        goal,
        targets: {
          kcal_target: result.kcal,
          protein_target_g: result.protein,
          carbs_target_g: result.carbs,
          fat_target_g: result.fat,
        },
      });
      if (response.ok) router.push("/settings#nutrition");
      else setError(response.message);
    });
  };

  return (
    <div className="space-y-6 px-4 pb-8">
      <fieldset className="space-y-3">
        <legend className="mb-2 text-sm font-semibold text-muted-foreground">You</legend>
        <div className="grid grid-cols-2 gap-3">
          {imperial ? (
            <div className="text-sm">
              <span className="mb-1 block text-muted-foreground">Height</span>
              <div className="flex gap-2">
                <input
                  aria-label="Feet"
                  inputMode="numeric"
                  placeholder="ft"
                  value={feet}
                  onChange={(e) => setFeet(e.target.value)}
                  className={inputClass}
                />
                <input
                  aria-label="Inches"
                  inputMode="numeric"
                  placeholder="in"
                  value={inches}
                  onChange={(e) => setInches(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
          ) : (
            <label className="text-sm">
              <span className="mb-1 block text-muted-foreground">Height (cm)</span>
              <input
                inputMode="decimal"
                placeholder="178"
                value={cm}
                onChange={(e) => setCm(e.target.value)}
                className={inputClass}
              />
            </label>
          )}
          <label className="text-sm">
            <span className="mb-1 block text-muted-foreground">Weight ({unit})</span>
            <input
              inputMode="decimal"
              placeholder={imperial ? "175" : "80"}
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-muted-foreground">Age</span>
            <input
              inputMode="numeric"
              placeholder="25"
              value={age}
              onChange={(e) => setAge(e.target.value)}
              className={inputClass}
            />
          </label>
        </div>

        <div>
          <span className="mb-1 block text-sm text-muted-foreground">
            Sex (used by the formula)
          </span>
          <SlidingSegments
            label="Sex"
            value={sex}
            onChange={setSex}
            options={[
              { value: "male", label: "Male" },
              { value: "female", label: "Female" },
              { value: "unspecified", label: "Prefer not" },
            ]}
          />
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-muted-foreground">Activity</legend>
        <div
          role="radiogroup"
          aria-label="Activity"
          className="divide-y overflow-hidden rounded-2xl border"
        >
          {(Object.keys(ACTIVITY) as ActivityLevel[]).map((level) => (
            <button
              key={level}
              type="button"
              role="radio"
              aria-checked={activity === level}
              onClick={() => setActivity(level)}
              className={cn(
                "flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors duration-200",
                activity === level ? "bg-secondary" : "hover:bg-secondary/60",
              )}
            >
              <span>
                <span className="block text-sm font-semibold">{ACTIVITY[level].label}</span>
                <span className="block text-xs text-muted-foreground">{ACTIVITY[level].hint}</span>
              </span>
              <span
                aria-hidden
                className={cn(
                  "grid size-5 shrink-0 place-items-center rounded-full border-2 transition-colors",
                  activity === level ? "border-foreground" : "border-muted-foreground/40",
                )}
              >
                {activity === level && <span className="size-2.5 rounded-full bg-foreground" />}
              </span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-muted-foreground">Goal</legend>
        <SlidingSegments
          label="Goal"
          value={goal}
          onChange={setGoal}
          options={(Object.keys(GOALS) as Goal[]).map((g) => ({ value: g, label: GOALS[g].label }))}
        />
        <p className="mt-2 text-xs text-muted-foreground">{GOALS[goal].hint}</p>
      </fieldset>

      <section aria-label="Result" aria-live="polite" className="rounded-2xl border p-4">
        {!result ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            Enter height, weight and age.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 text-center">
              <div>
                <div className="text-xs text-muted-foreground">Maintenance</div>
                <div className="text-xl font-bold tabular-nums">
                  {fmt.format(result.maintenance)}
                </div>
              </div>
              <div>
                <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
                  <span aria-hidden className="size-1.5 rounded-full bg-macro-kcal" />
                  {GOALS[goal].label} target
                </div>
                <div className="text-xl font-bold tabular-nums">{fmt.format(result.kcal)}</div>
              </div>
            </div>
            <dl className="mt-4 grid grid-cols-3 border-t pt-3 text-center">
              {[
                { label: "protein", value: result.protein, dot: "bg-macro-protein" },
                { label: "carbs", value: result.carbs, dot: "bg-macro-carbs" },
                { label: "fat", value: result.fat, dot: "bg-macro-fat" },
              ].map(({ label, value, dot }) => (
                <div key={label} className="flex flex-col-reverse">
                  <dt className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
                    <span aria-hidden className={`size-1.5 rounded-full ${dot}`} />
                    {label}
                  </dt>
                  <dd className="text-lg font-bold tabular-nums">{value}g</dd>
                </div>
              ))}
            </dl>
            {result.floored && (
              <p className="mt-3 text-xs text-muted-foreground">
                Capped at 1,200 kcal. Going lower should be supervised by a doctor.
              </p>
            )}
            <p className="mt-3 text-xs text-muted-foreground">
              An estimate (±10%). Adjust after 2–3 weeks based on how your weight actually trends.
            </p>
          </>
        )}
      </section>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={save}
        disabled={!result || pending}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary text-[15px] font-semibold text-primary-foreground transition-transform active:scale-[0.98] disabled:opacity-60"
      >
        {pending && <Spinner />}
        Use these targets
      </button>
    </div>
  );
}

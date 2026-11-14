"use client";

import { Camera, ChevronLeft, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";

import { Spinner } from "@/components/ui/spinner";
import { toBase64, toJpeg } from "@/lib/images/resize";

import { estimateMeal, logMeal, setAiMeals } from "./actions";
import { macrosFor } from "./macros";
import type { EstimatedItem } from "./meal-estimate";
import type { Meal } from "./types";

const fmt = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });

interface ReviewItem extends EstimatedItem {
  key: number;
  /** The grams field as typed, so it can be empty mid-edit. */
  grams: string;
}

const gramsOf = (item: ReviewItem) => Number(item.grams.replace(",", "."));
const validGrams = (g: number) => Number.isFinite(g) && g >= 0.1 && g <= 5000;

function Header({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={onBack}
        aria-label="Back"
        className="-ml-2 grid size-9 shrink-0 place-items-center rounded-full hover:bg-secondary"
      >
        <ChevronLeft className="size-6" strokeWidth={1.75} aria-hidden />
      </button>
      <h2 className="text-lg font-bold tracking-tight">{title}</h2>
    </div>
  );
}

/**
 * "4 eggs and 2 slices of toast", or a photo → estimated foods to review.
 * Three steps: opt in (once), describe, then check the items before anything
 * is saved. Estimates are a starting point, so every amount stays editable.
 */
export function MealEstimator({
  date,
  meal,
  enabled,
  initialText,
  onBack,
  onLogged,
}: {
  date: string;
  meal: Meal;
  /** Whether this member has opted in to sending meals to Gemini. */
  enabled: boolean;
  initialText: string;
  onBack: () => void;
  onLogged: () => void;
}) {
  const [optedIn, setOptedIn] = useState(enabled);
  const [text, setText] = useState(initialText);
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [items, setItems] = useState<ReviewItem[] | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);

  // Preview URLs hold the image in memory until they're released.
  const photoUrl = photo?.url;
  useEffect(() => {
    if (!photoUrl) return;
    return () => URL.revokeObjectURL(photoUrl);
  }, [photoUrl]);

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      // 1024 px is plenty for recognising food and keeps the upload small.
      const blob = await toJpeg(file, { maxEdge: 1024, quality: 0.8 });
      setPhoto({ blob, url: URL.createObjectURL(blob) });
    } catch {
      setError("That photo couldn't be read. Try another.");
    }
  };

  const estimate = () => {
    setError(null);
    startTransition(async () => {
      const result = await estimateMeal({
        text: text.trim() || undefined,
        imageBase64: photo ? await toBase64(photo.blob) : undefined,
      });
      if (!result.ok) return setError(result.message);
      setRemaining(result.data.remaining);
      if (result.data.items.length === 0) {
        return setError("Couldn't find any food in that. Try describing it differently.");
      }
      setItems(
        result.data.items.map((item, key) => ({ ...item, key, grams: String(item.quantity_g) })),
      );
    });
  };

  const shell =
    "flex flex-1 flex-col overflow-y-auto px-4 pt-3 pb-[max(env(safe-area-inset-bottom),1rem)]";
  const primary =
    "flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary text-[15px] font-semibold text-primary-foreground transition-transform active:scale-[0.98] disabled:opacity-60";

  // Step 1: the disclosure. Shown until the member turns the feature on.
  if (!optedIn) {
    return (
      <div className={shell}>
        <Header title="Describe or snap a meal" onBack={onBack} />
        <ul className="mt-4 space-y-3 text-[15px]">
          <li>
            Your description or photo is sent to <strong>Google Gemini</strong> to estimate calories
            and macros.
          </li>
          <li>
            Google may use it to improve its models, so leave out anything private. Faces and
            documents don&apos;t belong in a meal photo.
          </li>
          <li>cilogrm never stores your photos.</li>
          <li>Estimates can be 20–30% off. You check them before anything is saved.</li>
        </ul>
        {error && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="mt-auto pt-6">
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await setAiMeals(true);
                if (result.ok) setOptedIn(true);
                else setError(result.message);
              })
            }
            className={primary}
          >
            {pending && <Spinner />}
            Turn on
          </button>
          <p className="mt-3 text-center text-xs text-muted-foreground">
            You can turn it off in Settings.
          </p>
        </div>
      </div>
    );
  }

  // Step 3: review. Amounts are editable and items removable before saving.
  if (items) {
    const usable = items.filter((item) => validGrams(gramsOf(item)));
    const total = usable.reduce((sum, item) => sum + macrosFor(item.food, gramsOf(item)).kcal, 0);
    const allValid = usable.length === items.length && items.length > 0;

    return (
      <div className={shell}>
        <Header
          title="Check the estimate"
          onBack={() => {
            setItems(null);
            setError(null);
          }}
        />
        <ul className="mt-3 divide-y rounded-2xl border">
          {items.map((item) => {
            const grams = gramsOf(item);
            const macros = macrosFor(item.food, validGrams(grams) ? grams : 0);
            return (
              <li key={item.key} className="flex items-center gap-3 py-2.5 pr-1 pl-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{item.food.name}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {fmt.format(macros.kcal)} kcal · P {fmt.format(macros.protein)} · C{" "}
                    {fmt.format(macros.carbs)} · F {fmt.format(macros.fat)}
                  </p>
                </div>
                <label className="flex shrink-0 items-center gap-1.5 text-sm text-muted-foreground">
                  <input
                    inputMode="decimal"
                    autoComplete="off"
                    aria-label={`Grams of ${item.food.name}`}
                    aria-invalid={!validGrams(grams)}
                    value={item.grams}
                    onChange={(e) =>
                      setItems(
                        items.map((i) =>
                          i.key === item.key ? { ...i, grams: e.target.value } : i,
                        ),
                      )
                    }
                    className="h-10 w-16 rounded-xl bg-secondary text-center text-base font-semibold text-foreground tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:ring-2 aria-invalid:ring-destructive"
                  />
                  g
                </label>
                <button
                  type="button"
                  aria-label={`Remove ${item.food.name}`}
                  onClick={() => setItems(items.filter((i) => i.key !== item.key))}
                  className="grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
        {items.length === 0 && (
          <p className="mt-3 text-center text-sm text-muted-foreground">Nothing left to add.</p>
        )}
        {error && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="mt-auto pt-6">
          <button
            type="button"
            disabled={!allValid || pending}
            onClick={() => {
              setError(null);
              startTransition(async () => {
                const result = await logMeal({
                  date,
                  meal,
                  items: items.map((item) => ({
                    quantity_g: Math.round(gramsOf(item) * 10) / 10,
                    food: item.food,
                  })),
                });
                if (result.ok) onLogged();
                else setError(result.message);
              });
            }}
            className={primary}
          >
            {pending && <Spinner />}
            Add to {meal}
            {allValid && <span className="font-normal opacity-70">· {fmt.format(total)} kcal</span>}
          </button>
        </div>
      </div>
    );
  }

  // Step 2: describe it, photograph it, or both.
  const canEstimate = (text.trim().length > 0 || photo !== null) && !pending;
  return (
    <form
      className={shell}
      onSubmit={(e) => {
        e.preventDefault();
        if (canEstimate) estimate();
      }}
    >
      <Header title="Describe or snap a meal" onBack={onBack} />
      <label htmlFor="meal-description" className="sr-only">
        What did you eat?
      </label>
      <textarea
        id="meal-description"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="4 eggs and 2 slices of toast"
        maxLength={500}
        rows={3}
        className="mt-3 w-full resize-none rounded-xl bg-secondary p-3 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
      />

      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          void pickPhoto(e.target.files?.[0]);
          e.target.value = ""; // picking the same file again should still fire
        }}
      />
      {photo ? (
        <div className="relative mt-3 self-start">
          {/* A local blob preview: nothing for next/image to optimise. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo.url} alt="Your meal" className="size-28 rounded-2xl object-cover" />
          <button
            type="button"
            aria-label="Remove photo"
            onClick={() => setPhoto(null)}
            className="absolute -top-2 -right-2 grid size-7 place-items-center rounded-full border bg-background"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          className="mt-3 flex h-11 items-center gap-2 self-start rounded-full bg-secondary px-4 text-sm font-semibold"
        >
          <Camera className="size-4" aria-hidden />
          Add a photo
        </button>
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="mt-auto pt-6">
        <button type="submit" disabled={!canEstimate} className={primary}>
          {pending ? <Spinner /> : <Sparkles className="size-4" aria-hidden />}
          {pending ? "Estimating…" : "Estimate"}
        </button>
        {remaining !== null && (
          <p className="mt-3 text-center text-xs text-muted-foreground tabular-nums">
            {remaining} left today
          </p>
        )}
      </div>
    </form>
  );
}

"use client";

import { Plus, Search, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

import type { Food, RecentFood } from "./types";

type Status = "idle" | "loading" | "done" | "error";

/** Debounced USDA search through our /api proxy. Cancels stale requests. */
function useUsdaSearch(query: string) {
  const [state, setState] = useState<{ status: Status; foods: Food[]; for: string }>({
    status: "idle",
    foods: [],
    for: "",
  });
  const q = query.trim();

  useEffect(() => {
    if (q.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setState((s) => ({ ...s, status: "loading" }));
      try {
        const response = await fetch(`/api/foods/search?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(String(response.status));
        const body = (await response.json()) as { foods: Food[] };
        setState({ status: "done", foods: body.foods, for: q });
      } catch (error) {
        if ((error as Error).name !== "AbortError")
          setState({ status: "error", foods: [], for: q });
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q]);

  // Results for an older query are hidden rather than shown under the new one.
  if (q.length < 2) return { status: "idle" as Status, foods: [] };
  return { status: state.status, foods: state.for === q ? state.foods : [] };
}

const fmt = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });

function FoodRow({ food, detail, onPick }: { food: Food; detail?: string; onPick: () => void }) {
  return (
    <li>
      <button
        type="button"
        // Keep focus in the search box so the keyboard doesn't collapse mid-tap
        // (same fix as the exercise picker).
        onPointerDown={(e) => e.preventDefault()}
        onClick={onPick}
        className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-secondary"
      >
        <span className="min-w-0">
          <span className="block truncate">{food.name}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {[food.brand, detail].filter(Boolean).join(" · ")}
          </span>
        </span>
        <span className="shrink-0 text-sm font-semibold tabular-nums">
          {fmt.format(food.kcal_100)}
          <span className="font-normal text-muted-foreground"> /100g</span>
        </span>
      </button>
    </li>
  );
}

const matches = (food: Food, q: string) =>
  `${food.name} ${food.brand ?? ""}`.toLowerCase().includes(q.toLowerCase());

/**
 * Pick a food: recent and custom foods when the box is empty; when typing,
 * your own matches first, then USDA results.
 */
export function FoodSearch({
  recents,
  customFoods,
  onPick,
  onCreate,
  onDescribe,
  query,
  onQueryChange,
}: {
  recents: RecentFood[];
  customFoods: Food[];
  onPick: (food: Food, grams?: number) => void;
  onCreate: (name: string) => void;
  /** Open the AI estimator, carrying over whatever was typed. */
  onDescribe: (text: string) => void;
  /** Owned by the parent so it survives going to a food and back. */
  query: string;
  onQueryChange: (query: string) => void;
}) {
  const [tab, setTab] = useState<"recent" | "mine">(recents.length > 0 ? "recent" : "mine");
  const usda = useUsdaSearch(query);
  const q = query.trim();

  const yours = useMemo(() => {
    if (!q) return [];
    const recentKeys = new Set(recents.map((r) => r.custom_food_id).filter(Boolean));
    return [
      ...recents.filter((f) => matches(f, q)),
      ...customFoods.filter((f) => !recentKeys.has(f.custom_food_id) && matches(f, q)),
    ].slice(0, 8);
  }, [q, recents, customFoods]);

  const createRow = (
    <li>
      <button
        type="button"
        onPointerDown={(e) => e.preventDefault()}
        onClick={() => onCreate(q)}
        className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-secondary"
      >
        <Plus className="size-4" aria-hidden />
        <span>
          {q ? (
            <>
              Create <span className="font-semibold">“{q}”</span>
            </>
          ) : (
            "Create a food"
          )}
        </span>
      </button>
    </li>
  );

  // "4 eggs and 2 slices of toast" isn't a search; offer to estimate it.
  const describeRow = (
    <li>
      <button
        type="button"
        onPointerDown={(e) => e.preventDefault()}
        onClick={() => onDescribe(q)}
        className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-secondary"
      >
        <Sparkles className="size-4 shrink-0" aria-hidden />
        <span className="min-w-0 truncate">
          {q ? (
            <>
              Estimate <span className="font-semibold">“{q}”</span>
            </>
          ) : (
            "Describe or snap a meal"
          )}
        </span>
      </button>
    </li>
  );

  return (
    <>
      <form
        role="search"
        className="relative px-4 pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          const first = yours[0] ?? usda.foods[0];
          if (first)
            onPick(
              first,
              "last_quantity_g" in first ? (first as RecentFood).last_quantity_g : undefined,
            );
        }}
      >
        <Search
          className="pointer-events-none absolute top-1/2 left-7 mt-2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <input
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search foods"
          aria-label="Search foods"
          enterKeyHint="search"
          autoComplete="off"
          maxLength={60}
          className="h-11 w-full rounded-xl bg-secondary pr-3 pl-9 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
      </form>

      {!q && (
        <div role="tablist" aria-label="Your foods" className="mx-4 mt-3 grid grid-cols-2 border-b">
          {(["recent", "mine"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={cn(
                "-mb-px border-b-2 py-2.5 text-sm font-semibold",
                tab === t ? "border-foreground" : "border-transparent text-muted-foreground",
              )}
            >
              {t === "recent" ? "Recent" : "My foods"}
            </button>
          ))}
        </div>
      )}

      <ul className="mt-2 flex-1 overflow-y-auto px-2 pb-[max(env(safe-area-inset-bottom),1rem)]">
        {!q && describeRow}

        {!q &&
          tab === "recent" &&
          (recents.length === 0 ? (
            <li className="px-3 py-8 text-center text-sm text-muted-foreground">
              Foods you log show up here.
            </li>
          ) : (
            recents.map((food) => (
              <FoodRow
                key={`${food.source}:${food.external_id ?? food.custom_food_id ?? food.name}`}
                food={food}
                detail={`${fmt.format(food.last_quantity_g)} g last time`}
                onPick={() => onPick(food, food.last_quantity_g)}
              />
            ))
          ))}

        {!q && tab === "mine" && (
          <>
            {createRow}
            {customFoods.map((food) => (
              <FoodRow key={food.custom_food_id} food={food} onPick={() => onPick(food)} />
            ))}
          </>
        )}

        {q && (
          <>
            {yours.map((food) => (
              <FoodRow
                key={`yours:${food.source}:${food.external_id ?? food.custom_food_id}`}
                food={food}
                detail="yours"
                onPick={() =>
                  onPick(
                    food,
                    "last_quantity_g" in food ? (food as RecentFood).last_quantity_g : undefined,
                  )
                }
              />
            ))}
            {usda.foods.map((food) => (
              <FoodRow key={`usda:${food.external_id}`} food={food} onPick={() => onPick(food)} />
            ))}
            {usda.status === "loading" && (
              <li className="grid place-items-center py-6 text-muted-foreground">
                <Spinner className="size-5" label="Searching" />
              </li>
            )}
            {usda.status === "error" && (
              <li role="alert" className="px-3 py-4 text-center text-sm text-muted-foreground">
                Search is unavailable right now. Your foods still work.
              </li>
            )}
            {usda.status === "done" && usda.foods.length === 0 && yours.length === 0 && (
              <li className="px-3 py-4 text-center text-sm text-muted-foreground">No matches.</li>
            )}
            {createRow}
            {describeRow}
          </>
        )}
      </ul>
    </>
  );
}

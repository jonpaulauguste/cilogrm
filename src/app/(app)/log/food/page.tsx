import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageTitle, TopBar } from "@/components/shell/top-bar";
import { FoodLogger } from "@/features/nutrition/food-logger";
import { MacroSummary } from "@/features/nutrition/macro-summary";
import { sumEntries } from "@/features/nutrition/macros";
import { getCustomFoods, getDayLog, getRecentFoods } from "@/features/nutrition/queries";
import { requireMember } from "@/lib/auth/dal";
import { addDays, todayIn } from "@/lib/dates";

import { BackLink } from "../back-link";

export const metadata: Metadata = { title: "Food" };

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function dayLabel(date: string, today: string): string {
  if (date === today) return "Today";
  if (date === addDays(today, -1)) return "Yesterday";
  return new Intl.DateTimeFormat("en", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC", // `date` is a calendar day, not an instant
  }).format(new Date(`${date}T00:00:00Z`));
}

/** Today's food by default; ?date=YYYY-MM-DD for other days (no future days). */
export default async function LogFoodPage({ searchParams }: PageProps<"/log/food">) {
  const profile = await requireMember();
  const today = todayIn(profile.timezone);
  const { date: requested } = await searchParams;
  const date =
    typeof requested === "string" &&
    ISO_DATE.test(requested) &&
    requested <= today &&
    requested >= "2020-01-01"
      ? requested
      : today;

  const [entries, recents, customFoods] = await Promise.all([
    getDayLog(date),
    getRecentFoods(),
    getCustomFoods(),
  ]);

  const prev = addDays(date, -1);
  const next = addDays(date, 1);
  const dayHref = (d: string) => (d === today ? "/log/food" : `/log/food?date=${d}`);

  return (
    <>
      <TopBar className="justify-start gap-1">
        <BackLink />
        <PageTitle>Food</PageTitle>
      </TopBar>

      <nav aria-label="Day" className="flex items-center justify-between px-2 pb-3">
        <Link
          href={dayHref(prev)}
          replace
          aria-label="Previous day"
          className="grid size-10 place-items-center rounded-full hover:bg-secondary"
        >
          <ChevronLeft className="size-5" aria-hidden />
        </Link>
        <span className="font-semibold" aria-live="polite">
          {dayLabel(date, today)}
        </span>
        {date < today ? (
          <Link
            href={dayHref(next)}
            replace
            aria-label="Next day"
            className="grid size-10 place-items-center rounded-full hover:bg-secondary"
          >
            <ChevronRight className="size-5" aria-hidden />
          </Link>
        ) : (
          <span className="size-10" aria-hidden />
        )}
      </nav>

      <MacroSummary
        totals={sumEntries(entries)}
        targets={{
          kcal: profile.kcal_target,
          protein: profile.protein_target_g,
          carbs: profile.carbs_target_g,
          fat: profile.fat_target_g,
        }}
      />

      <div className="pb-6">
        <FoodLogger
          date={date}
          entries={entries}
          recents={recents}
          customFoods={customFoods}
          aiEnabled={profile.ai_meals_enabled_at !== null}
        />
      </div>
    </>
  );
}

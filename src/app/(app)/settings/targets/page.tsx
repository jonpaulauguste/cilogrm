import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageTitle, TopBar } from "@/components/shell/top-bar";
import { getBodyStats } from "@/features/nutrition/queries";
import { TdeeCalculator } from "@/features/nutrition/tdee-calculator";
import { requireMember } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Calorie calculator" };

/** Maintenance calories (TDEE) and goal-based targets from your stats. */
export default async function TargetsCalculatorPage() {
  const profile = await requireMember();
  const saved = await getBodyStats();

  return (
    <>
      <TopBar className="justify-start gap-1">
        <Link
          href="/settings#nutrition"
          aria-label="Back"
          className="-ml-2 grid size-10 place-items-center rounded-full"
        >
          <ChevronLeft className="size-7" strokeWidth={1.75} aria-hidden />
        </Link>
        <PageTitle>Calculator</PageTitle>
      </TopBar>
      <TdeeCalculator unit={profile.unit_pref} saved={saved} />
    </>
  );
}

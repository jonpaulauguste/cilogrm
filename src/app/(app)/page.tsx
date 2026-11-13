import { Plus, Users } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/shell/empty-state";
import { TopBar } from "@/components/shell/top-bar";
import { brand } from "@/lib/brand";

// Real values arrive with auth + workouts (Phases 1–3). Zeroes, never fake data.
const today = [
  { value: 0, label: "streak" },
  { value: 0, label: "kcal" },
  { value: 0, label: "sets" },
] as const;

export default function HomePage() {
  return (
    <>
      <TopBar>
        <h1 className="text-[26px] font-extrabold tracking-[-0.04em]">{brand.name}</h1>
      </TopBar>

      {/* Story-style row: you first; friends join here once invited. */}
      <section aria-label="Friends" className="flex gap-4 overflow-x-auto px-4 pt-1 pb-4">
        <Link href="/log/workout" className="flex w-16 shrink-0 flex-col items-center gap-1.5">
          <span className="relative grid size-16 place-items-center rounded-full border-2 border-dashed border-muted-foreground/60">
            <span className="size-12 rounded-full bg-secondary" />
            <span className="absolute -right-0.5 -bottom-0.5 grid size-6 place-items-center rounded-full border-2 border-background bg-foreground text-background">
              <Plus className="size-3.5" strokeWidth={3} aria-hidden />
            </span>
          </span>
          <span className="text-xs">you</span>
        </Link>
      </section>

      <section
        aria-label="Today"
        className="mx-4 grid grid-cols-3 divide-x divide-border rounded-2xl border py-3 text-center"
      >
        {today.map(({ value, label }) => (
          <div key={label}>
            <div className="text-xl font-bold tracking-tight">{value}</div>
            <div className="text-xs text-muted-foreground">{label}</div>
          </div>
        ))}
      </section>

      <EmptyState
        icon={Users}
        title="Your feed is quiet"
        hint="Friends' sessions and PRs show up here."
        action={
          <Link
            href="/search"
            className="mt-1 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-transform active:scale-95"
          >
            Find friends
          </Link>
        }
      />
    </>
  );
}

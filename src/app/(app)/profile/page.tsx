import { Dumbbell, UserRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { SettingsIcon } from "@/components/icons/nav-icons";
import { EmptyState } from "@/components/shell/empty-state";
import { PageTitle, TopBar } from "@/components/shell/top-bar";
import { Heatmap } from "@/features/consistency/heatmap";
import { requireMember } from "@/lib/auth/dal";
import { todayIn } from "@/lib/dates";

export const metadata: Metadata = { title: "Profile" };

const counts = [
  { value: 0, label: "workouts" },
  { value: 0, label: "streak" },
  { value: 0, label: "PRs" },
] as const;

export default async function ProfilePage() {
  const profile = await requireMember();
  // "Today" in the member's own timezone, so late sessions land on the right square.
  const today = todayIn(profile.timezone);

  return (
    <>
      {/* Mobile entry to Settings (Instagram puts it top-right of the profile);
          desktop has it in the sidebar instead. */}
      <TopBar
        end={
          <Link
            href="/settings"
            aria-label="Settings"
            className="grid size-10 place-items-center rounded-full lg:hidden"
          >
            <SettingsIcon className="size-6" />
          </Link>
        }
      >
        <PageTitle>{profile.username}</PageTitle>
      </TopBar>

      <section className="flex items-center gap-6 px-4 pt-2 pb-5">
        <span className="grid size-20 shrink-0 place-items-center rounded-full bg-secondary">
          <UserRound className="size-10 text-muted-foreground" strokeWidth={1.5} aria-hidden />
        </span>
        <dl className="grid flex-1 grid-cols-3 text-center">
          {counts.map(({ value, label }) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="text-lg font-bold tracking-tight">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {profile.display_name && (
        <p className="-mt-2 px-4 pb-4 text-sm font-semibold">{profile.display_name}</p>
      )}

      <section aria-label="Consistency" className="border-y px-4 py-4">
        <Heatmap today={today} />
      </section>

      <EmptyState icon={Dumbbell} title="No workouts yet" hint="Tap + to log your first." />
    </>
  );
}

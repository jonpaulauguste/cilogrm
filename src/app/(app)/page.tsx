import { ChevronRight, Plus, UserRound, Users } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/shell/empty-state";
import { WorkoutPost } from "@/components/social/workout-post";
import { TopBar } from "@/components/shell/top-bar";
import { currentStreak } from "@/features/consistency/streak";
import { getDayKcal } from "@/features/nutrition/queries";
import { getFeed, getMemberProfile } from "@/features/social/queries";
import { getActiveWorkout, getActivity, getWorkoutCount } from "@/features/workouts/queries";
import { requireMember } from "@/lib/auth/dal";
import { addDays, todayIn } from "@/lib/dates";
import { brand } from "@/lib/brand";

export default async function HomePage() {
  const profile = await requireMember();
  const todayIso = todayIn(profile.timezone);
  const [activity, workouts, active, posts, me, kcal] = await Promise.all([
    getActivity(addDays(todayIso, -400), todayIso),
    getWorkoutCount(),
    getActiveWorkout(),
    getFeed(),
    getMemberProfile(profile.username),
    getDayKcal(todayIso),
  ]);

  const today = [
    { value: currentStreak(Object.keys(activity), todayIso), label: "streak" },
    { value: kcal, label: "kcal" },
    { value: activity[todayIso] ?? 0, label: "sets" },
  ];
  const profileCounts = [
    { value: workouts, label: "workouts" },
    { value: me?.followers ?? 0, label: "followers" },
    { value: me?.following ?? 0, label: "following" },
  ];

  return (
    <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_18rem] xl:gap-10">
      <div className="min-w-0">
        {/* On desktop the sidebar carries the wordmark. */}
        <TopBar className="lg:hidden">
          <h1 className="text-[26px] font-extrabold tracking-[-0.04em]">{brand.name}</h1>
        </TopBar>
        <h1 className="hidden px-4 pb-4 text-[22px] font-bold tracking-tight lg:block">Home</h1>

        {active && (
          <Link
            href={`/workout/${active.id}`}
            className="mx-4 mb-4 flex items-center justify-between rounded-2xl bg-primary px-4 py-3.5 text-primary-foreground"
          >
            <span>
              <span className="block text-xs opacity-70">In progress</span>
              <span className="font-semibold">{active.name}</span>
            </span>
            <span className="flex items-center gap-1 text-sm font-semibold">
              Resume <ChevronRight className="size-4" aria-hidden />
            </span>
          </Link>
        )}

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

        {posts.length > 0 ? (
          <section aria-label="Feed" className="mt-2">
            {posts.map((post) => (
              <WorkoutPost key={post.workout_id} post={post} unit={profile.unit_pref} />
            ))}
          </section>
        ) : (
          <EmptyState
            icon={Users}
            title="Your feed is quiet"
            hint="Your workouts and your friends' show up here."
            action={
              <Link
                href="/search"
                className="mt-1 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-transform active:scale-95"
              >
                Find friends
              </Link>
            }
          />
        )}
      </div>

      {/* Wide screens: your profile at a glance, like Instagram/Hevy's right rail. */}
      <aside
        data-aside
        aria-label="You"
        className="hidden self-start rounded-2xl border p-6 text-center xl:sticky xl:top-6 xl:block"
      >
        <span className="mx-auto grid size-20 place-items-center rounded-full bg-secondary">
          <UserRound className="size-10 text-muted-foreground" strokeWidth={1.5} aria-hidden />
        </span>
        <p className="mt-3 font-semibold">{profile.username}</p>
        {profile.display_name && (
          <p className="text-sm text-muted-foreground">{profile.display_name}</p>
        )}
        <dl className="mt-4 grid grid-cols-3">
          {profileCounts.map(({ value, label }) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="font-bold">{value}</dd>
            </div>
          ))}
        </dl>
        <Link
          href="/profile"
          className="mt-5 block rounded-xl bg-secondary py-2.5 text-sm font-semibold transition-colors hover:bg-accent"
        >
          See profile
        </Link>
      </aside>
    </div>
  );
}

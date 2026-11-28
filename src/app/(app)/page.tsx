import { Plus, Users } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { EmptyState } from "@/components/shell/empty-state";
import { Avatar } from "@/components/social/avatar";
import { FeedSkeleton } from "@/components/social/feed-skeleton";
import { ProfileCounts } from "@/components/social/profile-counts";
import { WorkoutPost } from "@/components/social/workout-post";
import { TopBar } from "@/components/shell/top-bar";
import { getDayKcal } from "@/features/nutrition/queries";
import { getFeed, getMemberProfile } from "@/features/social/queries";
import { ResumeCard } from "@/features/workouts/resume-card";
import { getActiveWorkout, getActivity, getCurrentStreak } from "@/features/workouts/queries";
import { requireMember, type Profile } from "@/lib/auth/dal";
import { todayIn } from "@/lib/dates";
import { brand } from "@/lib/brand";

export default async function HomePage() {
  const profile = await requireMember();
  const todayIso = todayIn(profile.timezone);
  // The feed is the slowest read, so it streams in behind its own Suspense
  // boundary; everything above it renders as soon as these small reads land.
  const [streak, todaySets, active, me, kcal] = await Promise.all([
    getCurrentStreak(),
    getActivity(todayIso, todayIso),
    getActiveWorkout(),
    getMemberProfile(profile.username),
    getDayKcal(todayIso),
  ]);

  const today = [
    { value: streak, label: "streak" },
    { value: kcal, label: "kcal" },
    { value: todaySets[todayIso] ?? 0, label: "sets" },
  ];
  const profileCounts = [
    { value: me?.workouts ?? 0, label: "workouts" },
    { value: me?.followers ?? 0, label: "followers", href: `/u/${profile.username}/followers` },
    { value: me?.following ?? 0, label: "following", href: `/u/${profile.username}/following` },
  ];

  return (
    <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_18rem] xl:gap-10">
      <div className="min-w-0">
        {/* On desktop the sidebar carries the wordmark. */}
        <TopBar className="lg:hidden">
          <h1 className="text-[26px] font-extrabold tracking-[-0.04em]">{brand.name}</h1>
        </TopBar>
        <h1 className="hidden px-4 pb-4 text-[22px] font-bold tracking-tight lg:block">Home</h1>

        {active && <ResumeCard workout={active} />}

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

        <Suspense fallback={<FeedSkeleton />}>
          <HomeFeed profile={profile} />
        </Suspense>
      </div>

      {/* Wide screens: your profile at a glance, like Instagram/Hevy's right rail. */}
      <aside
        data-aside
        aria-label="You"
        className="hidden self-start rounded-2xl border p-6 text-center xl:sticky xl:top-6 xl:block"
      >
        <Avatar
          name={profile.username}
          path={profile.avatar_path}
          className="mx-auto size-20 text-2xl"
        />
        <p className="mt-3 font-semibold">{profile.username}</p>
        {profile.display_name && (
          <p className="text-sm text-muted-foreground">{profile.display_name}</p>
        )}
        <ProfileCounts counts={profileCounts} size="md" className="mt-4" />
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

async function HomeFeed({ profile }: { profile: Profile }) {
  const posts = await getFeed();
  if (posts.length === 0) {
    return (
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
    );
  }
  return (
    <section aria-label="Feed" className="mt-4">
      {posts.map((post) => (
        <WorkoutPost
          key={post.workout_id}
          post={post}
          unit={profile.unit_pref}
          viewerId={profile.id}
        />
      ))}
    </section>
  );
}

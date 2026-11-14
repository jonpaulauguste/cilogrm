import { ChevronRight, Dumbbell, TrendingUp } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { SettingsIcon } from "@/components/icons/nav-icons";
import { EmptyState } from "@/components/shell/empty-state";
import { PageTitle, TopBar } from "@/components/shell/top-bar";
import { AvatarUploader } from "@/components/social/avatar-uploader";
import { ProfileCounts } from "@/components/social/profile-counts";
import { WorkoutPost } from "@/components/social/workout-post";
import { Heatmap } from "@/features/consistency/heatmap";
import { currentStreak } from "@/features/consistency/streak";
import { getFeed, getMemberProfile } from "@/features/social/queries";
import { getActivity, getWorkoutCount } from "@/features/workouts/queries";
import { requireMember } from "@/lib/auth/dal";
import { addDays, todayIn } from "@/lib/dates";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const profile = await requireMember();
  // "Today" in the member's own timezone, so late sessions land on the right square.
  const today = todayIn(profile.timezone);
  // 26 weeks for the grid, plus a week of slack so the first column is complete.
  const [activity, workouts, me, posts] = await Promise.all([
    getActivity(addDays(today, -26 * 7 - 7), today),
    getWorkoutCount(),
    getMemberProfile(profile.username),
    getFeed(profile.id),
  ]);

  const counts = [
    { value: workouts, label: "workouts" },
    { value: currentStreak(Object.keys(activity), today), label: "streak" },
    { value: me?.followers ?? 0, label: "followers", href: `/u/${profile.username}/followers` },
    { value: me?.following ?? 0, label: "following", href: `/u/${profile.username}/following` },
  ];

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

      <section className="flex items-center gap-4 px-4 pt-2 pb-5">
        <AvatarUploader
          userId={profile.id}
          username={profile.username}
          path={profile.avatar_path}
        />
        <ProfileCounts counts={counts} />
      </section>

      {profile.display_name && (
        <p className="-mt-2 px-4 pb-4 text-sm font-semibold">{profile.display_name}</p>
      )}

      <section aria-label="Consistency" className="border-y px-4 py-4">
        <Heatmap today={today} counts={activity} />
      </section>

      <Link
        href="/progress"
        className="flex items-center justify-between border-b px-4 py-3.5 transition-colors hover:bg-secondary/60"
      >
        <span className="flex items-center gap-3 font-semibold">
          <TrendingUp className="size-5" aria-hidden />
          Progress
        </span>
        <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
      </Link>

      {posts.length === 0 ? (
        <EmptyState icon={Dumbbell} title="No workouts yet" hint="Tap + to log your first." />
      ) : (
        <section aria-label="Your workouts" className="pt-4">
          {posts.map((post) => (
            <WorkoutPost
              key={post.workout_id}
              post={post}
              unit={profile.unit_pref}
              viewerId={profile.id}
            />
          ))}
        </section>
      )}
    </>
  );
}

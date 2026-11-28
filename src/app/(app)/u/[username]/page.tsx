import { ChevronLeft, Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { EmptyState } from "@/components/shell/empty-state";
import { PageTitle, TopBar } from "@/components/shell/top-bar";
import { Avatar } from "@/components/social/avatar";
import { FeedList } from "@/components/social/feed-list";
import { FollowButton } from "@/components/social/follow-button";
import { ProfileCounts } from "@/components/social/profile-counts";
import { getFeed, getMemberProfile } from "@/features/social/queries";
import { requireMember } from "@/lib/auth/dal";

export async function generateMetadata({ params }: PageProps<"/u/[username]">): Promise<Metadata> {
  const { username } = await params;
  return { title: username };
}

/** Another member's profile. Posts only once they've approved your follow. */
export default async function MemberPage({ params }: PageProps<"/u/[username]">) {
  const me = await requireMember();
  const { username } = await params;
  if (!/^[a-z0-9_.]{3,20}$/i.test(username)) notFound();
  if (username.toLowerCase() === me.username) redirect("/profile");

  const member = await getMemberProfile(username);
  if (!member) notFound();
  const page = member.can_view ? await getFeed(member.id) : null;

  const counts = [
    { value: member.workouts, label: "workouts" },
    { value: member.followers, label: "followers", href: `/u/${member.username}/followers` },
    { value: member.following, label: "following", href: `/u/${member.username}/following` },
  ];

  return (
    <>
      <TopBar className="justify-start gap-1">
        <Link
          href="/search"
          aria-label="Back"
          className="-ml-2 grid size-10 place-items-center rounded-full"
        >
          <ChevronLeft className="size-7" strokeWidth={1.75} aria-hidden />
        </Link>
        <PageTitle>{member.username}</PageTitle>
      </TopBar>

      <section className="flex items-center gap-6 px-4 pt-2 pb-4">
        <Avatar name={member.username} path={member.avatar_path} className="size-20 text-2xl" />
        <ProfileCounts counts={counts} />
      </section>

      <div className="flex items-center justify-between gap-3 px-4 pb-4">
        <div className="min-w-0 text-sm">
          {member.display_name && <p className="truncate font-semibold">{member.display_name}</p>}
          {member.follows_me && <p className="text-muted-foreground">Follows you</p>}
        </div>
        <FollowButton
          userId={member.id}
          status={member.follow_status}
          followsMe={member.follows_me}
          className="min-w-28"
        />
      </div>

      <div className="border-t pt-4">
        {!member.can_view ? (
          <EmptyState
            icon={Lock}
            title="Follow to see workouts"
            hint={
              member.follow_status === "pending"
                ? "Waiting for them to approve."
                : "They'll need to approve your request."
            }
          />
        ) : !page || page.posts.length === 0 ? (
          <EmptyState icon={Lock} title="No workouts yet" />
        ) : (
          <FeedList
            page={page}
            authorId={member.id}
            unit={me.unit_pref}
            viewerId={me.id}
            label={`${member.username}'s workouts`}
            className=""
          />
        )}
      </div>
    </>
  );
}

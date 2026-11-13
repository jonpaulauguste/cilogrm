import { ChevronLeft, Lock, Search, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { EmptyState } from "@/components/shell/empty-state";
import { PageTitle, TopBar } from "@/components/shell/top-bar";
import { MemberRow } from "@/components/social/member-row";
import { RemoveFollowerButton } from "@/components/social/remove-follower-button";
import { getFollowList, getMemberProfile, type FollowListKind } from "@/features/social/queries";
import { requireMember } from "@/lib/auth/dal";
import { cn } from "cn";

const KINDS: FollowListKind[] = ["followers", "following"];
const isKind = (value: string): value is FollowListKind => (KINDS as string[]).includes(value);

export async function generateMetadata({
  params,
}: PageProps<"/u/[username]/[list]">): Promise<Metadata> {
  const { username, list } = await params;
  return { title: `${username} · ${list}` };
}

/**
 * A member's followers / following, with a filter box. Visible for yourself
 * and for members who've approved your follow (docs/adr/0003).
 */
export default async function FollowListPage({
  params,
  searchParams,
}: PageProps<"/u/[username]/[list]">) {
  const me = await requireMember();
  const { username, list } = await params;
  if (!isKind(list) || !/^[a-z0-9_.]{3,20}$/i.test(username)) notFound();

  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 30) : "";

  const member = await getMemberProfile(username);
  if (!member) notFound();
  const isMe = member.id === me.id;
  const people = member.can_view ? await getFollowList(member.username, list, query) : [];
  const counts: Record<FollowListKind, number> = {
    followers: member.followers,
    following: member.following,
  };

  return (
    <>
      <TopBar className="justify-start gap-1">
        <Link
          href={isMe ? "/profile" : `/u/${member.username}`}
          aria-label="Back"
          className="-ml-2 grid size-10 place-items-center rounded-full"
        >
          <ChevronLeft className="size-7" strokeWidth={1.75} aria-hidden />
        </Link>
        <PageTitle>{member.username}</PageTitle>
      </TopBar>

      {/* Tabs are links, so each list has its own URL and Back works. */}
      <nav aria-label="Connections" className="grid grid-cols-2 border-b">
        {KINDS.map((kind) => (
          <Link
            key={kind}
            href={`/u/${member.username}/${kind}`}
            aria-current={kind === list ? "page" : undefined}
            replace
            className={cn(
              "-mb-px border-b-2 py-3 text-center text-sm font-semibold capitalize transition-colors",
              kind === list
                ? "border-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {counts[kind]} {kind}
          </Link>
        ))}
      </nav>

      {!member.can_view ? (
        <EmptyState
          icon={Lock}
          title={`Follow to see ${list}`}
          hint="They'll need to approve your request."
        />
      ) : (
        <>
          {/* Plain GET form: filtering works before JS loads, like /search. */}
          <form role="search" className="relative px-4 pt-3">
            <Search
              className="pointer-events-none absolute top-1/2 left-7 mt-1.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <label htmlFor="q" className="sr-only">
              Search {list}
            </label>
            <input
              id="q"
              name="q"
              type="search"
              defaultValue={query}
              placeholder="Search"
              autoComplete="off"
              autoCapitalize="none"
              enterKeyHint="search"
              maxLength={30}
              className="h-10 w-full rounded-xl bg-secondary pr-3 pl-9 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
            />
          </form>

          {people.length === 0 ? (
            <EmptyState
              icon={query ? Search : Users}
              title={
                query
                  ? "No one found"
                  : list === "followers"
                    ? "No followers yet"
                    : "Not following anyone yet"
              }
              hint={query ? `Nobody matches “${query}”.` : undefined}
            />
          ) : (
            <ul className="px-4 pt-1 pb-4">
              {people.map((person) => (
                <MemberRow
                  key={person.id}
                  member={person}
                  action={
                    person.follow_status === "self" ? (
                      <span />
                    ) : isMe && list === "followers" ? (
                      <RemoveFollowerButton followerId={person.id} />
                    ) : undefined
                  }
                />
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}

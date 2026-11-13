import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState } from "@/components/shell/empty-state";
import { TopBar } from "@/components/shell/top-bar";
import { Avatar } from "@/components/social/avatar";
import { FollowButton } from "@/components/social/follow-button";
import { searchMembers } from "@/features/social/queries";
import { requireMember } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Search" };

/** Find friends by username or name. A plain GET form: works before JS loads. */
export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  await requireMember();
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 30) : "";
  const results = query ? await searchMembers(query) : [];

  return (
    <>
      <TopBar>
        <form role="search" action="/search" className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <label htmlFor="q" className="sr-only">
            Search people
          </label>
          <input
            id="q"
            name="q"
            type="search"
            defaultValue={query}
            placeholder="Search people"
            autoComplete="off"
            autoCapitalize="none"
            enterKeyHint="search"
            maxLength={30}
            className="h-10 w-full rounded-xl bg-secondary pr-3 pl-9 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </form>
      </TopBar>

      {!query ? (
        <EmptyState icon={Search} title="Find your people" hint="Search by username or name." />
      ) : results.length === 0 ? (
        <EmptyState icon={Search} title="No one found" hint={`Nobody matches “${query}”.`} />
      ) : (
        <ul className="px-4">
          {results.map((member) => (
            <li key={member.id} className="flex items-center justify-between gap-3 py-2.5">
              <Link href={`/u/${member.username}`} className="flex min-w-0 items-center gap-3">
                <Avatar name={member.username} className="size-11" />
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{member.username}</span>
                  {member.display_name && (
                    <span className="block truncate text-sm text-muted-foreground">
                      {member.display_name}
                    </span>
                  )}
                </span>
              </Link>
              <FollowButton
                userId={member.id}
                status={member.follow_status}
                followsMe={member.follows_me}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

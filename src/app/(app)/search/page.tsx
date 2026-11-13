import { Search } from "lucide-react";
import type { Metadata } from "next";

import { EmptyState } from "@/components/shell/empty-state";
import { TopBar } from "@/components/shell/top-bar";
import { MemberRow } from "@/components/social/member-row";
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
            <MemberRow key={member.id} member={member} />
          ))}
        </ul>
      )}
    </>
  );
}

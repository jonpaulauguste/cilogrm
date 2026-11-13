import { Search } from "lucide-react";
import type { Metadata } from "next";

import { EmptyState } from "@/components/shell/empty-state";
import { TopBar } from "@/components/shell/top-bar";

export const metadata: Metadata = { title: "Search" };

export default function SearchPage() {
  return (
    <>
      <TopBar>
        <form role="search" action="/search" className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <label htmlFor="q" className="sr-only">
            Search people, exercises and foods
          </label>
          <input
            id="q"
            name="q"
            type="search"
            placeholder="Search"
            autoComplete="off"
            enterKeyHint="search"
            className="h-10 w-full rounded-xl bg-secondary pr-3 pl-9 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </form>
      </TopBar>
      <EmptyState icon={Search} title="Find your people" hint="Friends, exercises, foods." />
    </>
  );
}

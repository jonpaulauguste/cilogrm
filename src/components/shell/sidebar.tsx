"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { PlusIcon } from "@/components/icons/nav-icons";
import { Avatar } from "@/components/social/avatar";
import { brand } from "@/lib/brand";
import { cn } from "@/lib/utils";

import { LogDrawer } from "./log-drawer";
import { NAV, isActive, type NavItem } from "./nav-items";
import { UnseenDot } from "./unseen-dot";

const items: NavItem[] = [NAV.home, NAV.activity, NAV.profile, NAV.settings];

/**
 * Desktop navigation (lg+): labelled left sidebar, the convention web apps
 * like Instagram and Hevy use once there is room for words.
 */
export function Sidebar({
  username,
  avatarPath,
  hasUnseenActivity,
}: {
  username: string;
  avatarPath: string | null;
  hasUnseenActivity: boolean;
}) {
  const pathname = usePathname();

  return (
    <aside
      aria-label="Primary"
      className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r px-3 py-6 lg:flex"
    >
      <Link href="/" className="px-3 text-[26px] font-extrabold tracking-[-0.04em]">
        {brand.name}
      </Link>

      <Link
        href="/search"
        className={cn(
          "mt-6 flex h-10 items-center gap-2 rounded-xl bg-secondary px-3 text-sm text-muted-foreground transition-colors hover:text-foreground",
          isActive(pathname, NAV.search.href) && "text-foreground ring-2 ring-ring",
        )}
      >
        <Search className="size-4" aria-hidden />
        Search
      </Link>

      <nav className="mt-4 flex flex-col gap-1">
        {items.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          const unseen = href === NAV.activity.href && hasUnseenActivity && !active;
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] transition-colors hover:bg-secondary",
                active && "font-semibold",
              )}
            >
              <span className="relative">
                <Icon
                  active={active}
                  className={cn("size-6", active && "motion-safe:animate-tab-pop")}
                />
                {unseen && <UnseenDot className="-top-0.5 -right-1" />}
              </span>
              {label}
              {unseen && <span className="sr-only">, new</span>}
            </Link>
          );
        })}
      </nav>

      <LogDrawer
        trigger={
          <button
            type="button"
            className="mt-4 flex h-11 items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground transition-transform active:scale-[0.98]"
          >
            <PlusIcon className="size-5" />
            Log
          </button>
        }
      />

      <Link
        href={NAV.profile.href}
        className="mt-auto flex items-center gap-3 rounded-xl px-3 py-2 transition-colors hover:bg-secondary"
      >
        <Avatar name={username} path={avatarPath} />
        <span className="truncate text-sm font-semibold">{username}</span>
      </Link>
    </aside>
  );
}

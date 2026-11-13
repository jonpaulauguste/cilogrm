"use client";

import { cn } from "cn";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType } from "react";

import {
  ActivityIcon,
  HomeIcon,
  PlusIcon,
  ProfileIcon,
  SearchIcon,
} from "@/components/icons/nav-icons";
import { useScrollCompact } from "@/hooks/use-scroll-compact";

import { LogDrawer } from "./log-drawer";

interface Tab {
  href: string;
  label: string;
  icon: ComponentType<{ active?: boolean; className?: string }>;
}

const left: Tab[] = [
  { href: "/", label: "Home", icon: HomeIcon },
  { href: "/search", label: "Search", icon: SearchIcon },
];
const right: Tab[] = [
  { href: "/activity", label: "Activity", icon: ActivityIcon },
  { href: "/profile", label: "Profile", icon: ProfileIcon },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

/**
 * Floating frosted-glass tab bar. Icon-only (labels are for screen readers),
 * active tab shown as a filled icon. Compacts while scrolling down.
 */
export function BottomNav() {
  const pathname = usePathname();
  const compact = useScrollCompact();

  const renderTab = ({ href, label, icon: Icon }: Tab) => {
    const active = isActive(pathname, href);
    return (
      <Link
        key={href}
        href={href}
        aria-label={label}
        aria-current={active ? "page" : undefined}
        className="grid h-full flex-1 place-items-center rounded-full transition-[opacity,transform] duration-150 hover:opacity-60 active:scale-90 lg:h-14 lg:w-full lg:flex-none"
      >
        <Icon
          active={active}
          className={cn(
            "transition-[width,height] duration-300 ease-out-expo motion-reduce:transition-none",
            compact ? "size-[22px]" : "size-[26px]",
            "lg:size-[26px]",
          )}
        />
      </Link>
    );
  };

  return (
    <nav
      aria-label="Primary"
      data-compact={compact || undefined}
      className={cn(
        "fixed inset-x-0 bottom-[max(env(safe-area-inset-bottom),1rem)] z-40 mx-auto flex items-center px-1.5",
        "rounded-full border border-glass-border bg-glass shadow-[0_8px_32px_-8px_rgb(0_0_0/0.25)] backdrop-blur-xl backdrop-saturate-150",
        "transition-[width,height,transform] duration-300 ease-out-expo motion-reduce:transition-none",
        compact ? "h-12 w-[min(17rem,calc(100%-3rem))]" : "h-16 w-[min(21rem,calc(100%-2rem))]",
        // Desktop: Instagram/YouTube move navigation to a left rail; no compaction there.
        "lg:inset-x-auto lg:top-1/2 lg:bottom-auto lg:left-6 lg:h-auto lg:w-16 lg:-translate-y-1/2 lg:flex-col lg:px-0 lg:py-2",
      )}
    >
      {left.map(renderTab)}
      <div className="grid h-full flex-1 place-items-center lg:h-16 lg:w-full lg:flex-none">
        <LogDrawer
          trigger={
            <button
              type="button"
              aria-label="Log"
              className={cn(
                "grid place-items-center rounded-full bg-primary text-primary-foreground transition-[width,height,transform] duration-300 ease-out-expo active:scale-90 motion-reduce:transition-none",
                compact ? "size-9" : "size-11",
                "lg:size-11",
              )}
            >
              <PlusIcon className={cn(compact ? "size-5" : "size-6", "lg:size-6")} />
            </button>
          }
        />
      </div>
      {right.map(renderTab)}
    </nav>
  );
}

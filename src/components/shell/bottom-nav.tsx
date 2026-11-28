"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { PlusIcon } from "@/components/icons/nav-icons";
import { useScrollCompact } from "@/hooks/use-scroll-compact";
import { cn } from "@/lib/utils";

import { LogDrawer } from "./log-drawer";
import { NAV, isActive, type NavItem } from "./nav-items";
import { UnseenDot } from "./unseen-dot";

const left: NavItem[] = [NAV.home, NAV.search];
const right: NavItem[] = [NAV.activity, NAV.profile];

/**
 * Mobile/tablet tab bar: floating frosted pill, icon-only (labels are for
 * screen readers), active tab shown as a filled icon. Compacts while scrolling
 * down. Replaced by <Sidebar /> from the `lg` breakpoint.
 */
export function BottomNav({ hasUnseenActivity }: { hasUnseenActivity: boolean }) {
  const pathname = usePathname();
  const compact = useScrollCompact();

  const renderTab = ({ href, label, icon: Icon }: NavItem) => {
    const active = isActive(pathname, href);
    // No dot while you're on Activity: you're looking at it.
    const unseen = href === NAV.activity.href && hasUnseenActivity && !active;
    return (
      <Link
        key={href}
        href={href}
        aria-label={unseen ? `${label}, new` : label}
        aria-current={active ? "page" : undefined}
        className="grid h-full flex-1 place-items-center rounded-full transition-[opacity,transform] duration-150 hover:opacity-60 active:scale-90"
      >
        <span className="relative">
          <Icon
            active={active}
            className={cn(
              "transition-[width,height] duration-300 ease-out-expo motion-reduce:transition-none",
              compact ? "size-[22px]" : "size-[26px]",
              // Instagram-style feedback: the icon pops as it fills in.
              active && "motion-safe:animate-tab-pop",
            )}
          />
          {unseen && <UnseenDot className="-top-0.5 -right-1" />}
        </span>
      </Link>
    );
  };

  return (
    <nav
      aria-label="Primary"
      data-compact={compact || undefined}
      className={cn(
        "fixed inset-x-0 bottom-[max(env(safe-area-inset-bottom),1rem)] z-40 mx-auto flex items-center px-1.5 lg:hidden",
        "rounded-full border border-glass-border bg-glass shadow-[0_8px_32px_-8px_rgb(0_0_0/0.25)] backdrop-blur-xl backdrop-saturate-150",
        "transition-[width,height] duration-300 ease-out-expo motion-reduce:transition-none",
        compact ? "h-12 w-[min(17rem,calc(100%-3rem))]" : "h-16 w-[min(21rem,calc(100%-2rem))]",
      )}
    >
      {left.map(renderTab)}
      <div className="grid h-full flex-1 place-items-center">
        <LogDrawer
          trigger={
            <button
              type="button"
              aria-label="Log"
              className={cn(
                "grid place-items-center rounded-full bg-primary text-primary-foreground transition-[width,height,transform] duration-300 ease-out-expo active:scale-90 motion-reduce:transition-none",
                compact ? "size-9" : "size-11",
              )}
            >
              <PlusIcon className={compact ? "size-5" : "size-6"} />
            </button>
          }
        />
      </div>
      {right.map(renderTab)}
    </nav>
  );
}

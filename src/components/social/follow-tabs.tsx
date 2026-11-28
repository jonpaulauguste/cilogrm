"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import type { FollowListKind } from "@/features/social/queries";
import { cn } from "@/lib/utils";

const KINDS: FollowListKind[] = ["followers", "following"];

/**
 * Followers | Following with a sliding underline and panels that slide
 * across, like Instagram. Both lists are server-rendered up front so the
 * switch is instant; the URL is kept in sync (replaceState), so Back and
 * shared links still land on the right tab.
 */
export function FollowTabs({
  username,
  initial,
  counts,
  panels,
}: {
  username: string;
  initial: FollowListKind;
  counts: Record<FollowListKind, number>;
  panels: Record<FollowListKind, ReactNode>;
}) {
  const [active, setActive] = useState(initial);
  // While sliding, both panels keep their height; once settled, the hidden
  // one collapses so a short list isn't followed by a long blank scroll.
  const [settled, setSettled] = useState(true);
  const tabs = useRef<Record<string, HTMLButtonElement | null>>({});
  const index = KINDS.indexOf(active);

  const select = (kind: FollowListKind) => {
    if (kind === active) return;
    // Under Reduce Motion nothing animates, so no transitionend would fire.
    setSettled(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    setActive(kind);
    const url = new URL(window.location.href);
    url.pathname = `/u/${username}/${kind}`;
    window.history.replaceState(window.history.state, "", url);
  };

  // Arrow keys move between tabs (WAI-ARIA tabs pattern).
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const next = KINDS[(index + (e.key === "ArrowRight" ? 1 : -1) + KINDS.length) % KINDS.length];
    select(next);
    tabs.current[next]?.focus();
  };

  return (
    <>
      <div role="tablist" aria-label="Connections" className="relative grid grid-cols-2 border-b">
        {KINDS.map((kind) => (
          <button
            key={kind}
            ref={(el) => {
              tabs.current[kind] = el;
            }}
            type="button"
            role="tab"
            id={`tab-${kind}`}
            aria-selected={kind === active}
            aria-controls={`panel-${kind}`}
            tabIndex={kind === active ? 0 : -1}
            onClick={() => select(kind)}
            onKeyDown={onKeyDown}
            className={cn(
              "py-3 text-center text-sm font-semibold capitalize transition-colors duration-300",
              kind === active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {counts[kind]} {kind}
          </button>
        ))}
        <span
          aria-hidden
          className="absolute bottom-0 left-0 h-0.5 w-1/2 bg-foreground motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out-expo"
          style={{ transform: `translateX(${index * 100}%)` }}
        />
      </div>

      <div className="overflow-hidden">
        <div
          className="flex w-[200%] items-start motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out-expo"
          style={{ transform: `translateX(-${index * 50}%)` }}
          onTransitionEnd={(e) => {
            if (e.target === e.currentTarget) setSettled(true);
          }}
        >
          {KINDS.map((kind) => {
            const hidden = kind !== active;
            return (
              <section
                key={kind}
                id={`panel-${kind}`}
                role="tabpanel"
                aria-labelledby={`tab-${kind}`}
                inert={hidden}
                className={cn("w-1/2 min-w-0", hidden && settled && "h-0 overflow-hidden")}
              >
                {panels[kind]}
              </section>
            );
          })}
        </div>
      </div>
    </>
  );
}

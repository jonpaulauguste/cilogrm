"use client";

import { ArrowDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

/** Indicator travel (px, after rubber-banding) that arms a refresh: ~110px of finger. */
const TRIGGER = 56;
/** Indicator never travels further than this, however far you pull. */
const MAX_PULL = 96;
/** Finger movement is halved, so the indicator lags the finger like a rubber band. */
const RESISTANCE = 0.5;

function isInstalledApp(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    // iOS Safari's non-standard flag for home-screen apps.
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/**
 * Instagram-style pull-to-refresh. Only active in the installed home-screen
 * app: browsers already have their own, and iOS standalone apps have none.
 * Refreshing re-runs the Server Components for the current screen
 * (router.refresh), so data updates without losing client state.
 */
export function PullToRefresh() {
  const router = useRouter();
  const [pull, setPull] = useState(0);
  const [refreshing, startRefresh] = useTransition();
  const start = useRef<{ x: number; y: number } | null>(null);
  const pullRef = useRef(0);

  useEffect(() => {
    if (!isInstalledApp()) return;

    const onStart = (e: TouchEvent) => {
      // Only from the very top of the page, with one finger.
      start.current =
        window.scrollY <= 0 && e.touches.length === 1
          ? { x: e.touches[0].clientX, y: e.touches[0].clientY }
          : null;
    };

    const onMove = (e: TouchEvent) => {
      if (!start.current) return;
      const dy = e.touches[0].clientY - start.current.y;
      const dx = e.touches[0].clientX - start.current.x;
      // Ignore upward and mostly-horizontal gestures (e.g. scrolling the heatmap).
      if (dy <= 0 || Math.abs(dx) > dy) {
        pullRef.current = 0;
        setPull(0);
        return;
      }
      // Rubber-band: the indicator moves at half the finger's speed, capped.
      const eased = Math.min(MAX_PULL, dy * RESISTANCE);
      pullRef.current = eased;
      setPull(eased);
    };

    const onEnd = () => {
      if (pullRef.current >= TRIGGER) {
        startRefresh(() => router.refresh());
      }
      start.current = null;
      pullRef.current = 0;
      setPull(0);
    };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, [router]);

  const armed = pull >= TRIGGER;
  const visible = pull > 0 || refreshing;
  const offset = refreshing ? TRIGGER : pull;

  return (
    <div
      aria-hidden={!refreshing}
      className="pointer-events-none fixed inset-x-0 top-[env(safe-area-inset-top)] z-50 flex justify-center"
    >
      <div
        className={cn(
          "grid size-10 place-items-center rounded-full border border-glass-border bg-card shadow-[0_4px_16px_-4px_rgb(0_0_0/0.25)]",
          // Snap back smoothly on release; follow the finger 1:1 while pulling.
          pull === 0 && "transition-[transform,opacity] duration-300 ease-out-expo",
          visible ? "opacity-100" : "opacity-0",
        )}
        style={{ transform: `translateY(${offset - 44}px)` }}
      >
        {refreshing ? (
          <Spinner className="size-5" label="Refreshing" />
        ) : (
          <ArrowDown
            className={cn("size-5 transition-transform duration-200", armed && "rotate-180")}
            aria-hidden
          />
        )}
      </div>
    </div>
  );
}

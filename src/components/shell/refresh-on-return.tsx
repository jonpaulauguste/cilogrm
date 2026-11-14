"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const MIN_AWAY_MS = 60_000;

/**
 * Re-fetches the current screen when you come back to the app after a minute
 * or more away. An installed PWA can sit in the background for hours; without
 * this the feed and the Activity dot would show whatever was true when you
 * left. Cheaper and simpler than a realtime connection at this scale.
 */
export function RefreshOnReturn() {
  const router = useRouter();

  useEffect(() => {
    let hiddenAt: number | null = null;
    const onChange = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
      } else if (hiddenAt !== null && Date.now() - hiddenAt >= MIN_AWAY_MS) {
        hiddenAt = null;
        router.refresh();
      }
    };
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, [router]);

  return null;
}

"use client";

import { useEffect } from "react";

import { markActivitySeen } from "@/features/social/actions";

/**
 * Clears the dot on the heart once Activity is actually on screen. A client
 * effect rather than a write during the server render: rendering must stay
 * free of side effects (prefetches render pages nobody has opened).
 */
export function MarkSeen({ unseen }: { unseen: boolean }) {
  useEffect(() => {
    if (unseen) void markActivitySeen();
  }, [unseen]);
  return null;
}

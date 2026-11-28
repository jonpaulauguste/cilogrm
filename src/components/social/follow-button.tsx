"use client";

import { useState, useTransition } from "react";

import { follow, unfollow } from "@/features/social/actions";
import type { FollowStatus } from "@/features/social/queries";
import { cn } from "@/lib/utils";

const LABEL: Record<Exclude<FollowStatus, "self">, string> = {
  none: "Follow",
  pending: "Requested",
  accepted: "Following",
};

/**
 * Follow → Requested (until they approve) → Following. Tapping Requested or
 * Following undoes it. Primary style only for the call to action.
 */
export function FollowButton({
  userId,
  status,
  followsMe = false,
  className,
}: {
  userId: string;
  status: FollowStatus;
  followsMe?: boolean;
  className?: string;
}) {
  const [, startTransition] = useTransition();
  // Plain state with rollback (see LikeButton for why not useOptimistic).
  const [current, setCurrent] = useState(status);
  if (current === "self") return null;

  const toggle = () => {
    const previous = current;
    const next = current === "none" ? "pending" : "none";
    setCurrent(next);
    startTransition(async () => {
      const result = next === "pending" ? await follow(userId) : await unfollow(userId);
      if (!result.ok) setCurrent(previous);
    });
  };

  const label = current === "none" && followsMe ? "Follow back" : LABEL[current];

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={current !== "none"}
      className={cn(
        "h-9 rounded-full px-4 text-sm font-semibold transition-colors active:scale-[0.97]",
        current === "none" ? "bg-primary text-primary-foreground" : "bg-secondary",
        className,
      )}
    >
      {label}
    </button>
  );
}

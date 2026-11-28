"use client";

import { useState, useTransition } from "react";

import { ActivityIcon } from "@/components/icons/nav-icons";
import { setLike } from "@/features/social/actions";
import { cn } from "@/lib/utils";

interface LikeButtonProps {
  workoutId: string;
  liked: boolean;
  count: number;
}

/**
 * Heart toggle: flips instantly, pops as it fills, and rolls back only if the
 * save fails. Plain state (not useOptimistic): the like action deliberately
 * doesn't re-render the feed, and useOptimistic would snap back to the stale
 * server value as soon as the action finished.
 */
export function LikeButton({ workoutId, liked, count }: LikeButtonProps) {
  const [, startTransition] = useTransition();
  const [state, setState] = useState({ liked, count });

  const toggle = () => {
    const previous = state;
    const next = { liked: !state.liked, count: state.count + (state.liked ? -1 : 1) };
    setState(next);
    startTransition(async () => {
      const result = await setLike(workoutId, next.liked);
      if (!result.ok) setState(previous);
    });
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={state.liked}
      aria-label={state.liked ? "Unlike" : "Like"}
      className="-ml-2 flex h-10 items-center gap-1.5 rounded-full px-2 text-sm font-semibold"
    >
      <ActivityIcon
        active={state.liked}
        className={cn("size-6", state.liked && "motion-safe:animate-tab-pop")}
      />
      <span className="tabular-nums">{state.count > 0 ? state.count : ""}</span>
    </button>
  );
}

"use client";

import { useState, useTransition } from "react";

import { Spinner } from "@/components/ui/spinner";
import { acceptFollower, removeFollower } from "@/features/social/actions";

/** Confirm / Delete on a follow request (Instagram's wording and order). */
export function RequestActions({ followerId }: { followerId: string }) {
  const [pending, startTransition] = useTransition();
  const [resolved, setResolved] = useState<"accepted" | "declined" | null>(null);

  if (resolved) {
    return (
      <span className="text-sm text-muted-foreground">
        {resolved === "accepted" ? "Accepted" : "Removed"}
      </span>
    );
  }

  const run = (action: typeof acceptFollower, outcome: "accepted" | "declined") =>
    startTransition(async () => {
      const result = await action(followerId);
      if (result.ok) setResolved(outcome);
    });

  return (
    <div className="flex shrink-0 gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => run(acceptFollower, "accepted")}
        className="flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60"
      >
        {pending && <Spinner />}
        Confirm
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => run(removeFollower, "declined")}
        className="h-9 rounded-full bg-secondary px-4 text-sm font-semibold disabled:opacity-60"
      >
        Delete
      </button>
    </div>
  );
}

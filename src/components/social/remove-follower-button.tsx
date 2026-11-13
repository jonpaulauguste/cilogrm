"use client";

import { useState, useTransition } from "react";

import { Spinner } from "@/components/ui/spinner";
import { removeFollower } from "@/features/social/actions";

/** "Remove" on your own followers list (Instagram's wording). They aren't notified. */
export function RemoveFollowerButton({ followerId }: { followerId: string }) {
  const [pending, startTransition] = useTransition();
  const [removed, setRemoved] = useState(false);

  if (removed) return <span className="text-sm text-muted-foreground">Removed</span>;

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await removeFollower(followerId);
          if (result.ok) setRemoved(true);
        })
      }
      className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-secondary px-4 text-sm font-semibold disabled:opacity-60"
    >
      {pending && <Spinner />}
      Remove
    </button>
  );
}

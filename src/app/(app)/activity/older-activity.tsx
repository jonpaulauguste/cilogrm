"use client";

import { useState, useTransition } from "react";

import { Spinner } from "@/components/ui/spinner";
import { loadOlderActivity } from "@/features/social/actions";
import { ACTIVITY_PAGE_SIZE, activityCursor, type ActivityCursor } from "@/features/social/paging";
import type { ActivityEvent } from "@/features/social/queries";

import { ActivityRow, activityKey } from "./activity-row";

/** "Show older" below Activity: appends earlier events a page at a time. */
export function OlderActivity({ oldest }: { oldest: ActivityCursor }) {
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [cursor, setCursor] = useState<ActivityCursor | null>(oldest);
  const [error, setError] = useState<string | null>(null);
  const [pending, startLoading] = useTransition();

  const load = () => {
    if (!cursor) return;
    startLoading(async () => {
      const result = await loadOlderActivity(cursor);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setError(null);
      setEvents((prev) => [...prev, ...result.data]);
      const last = result.data.at(-1);
      setCursor(result.data.length === ACTIVITY_PAGE_SIZE && last ? activityCursor(last) : null);
    });
  };

  return (
    <>
      {events.length > 0 && (
        <ul>
          {events.map((event) => (
            <ActivityRow key={activityKey(event)} event={event} />
          ))}
        </ul>
      )}
      {cursor && (
        <div className="flex flex-col items-center gap-2 py-3">
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={load}
            disabled={pending}
            className="flex h-10 items-center gap-2 rounded-full px-5 text-sm font-semibold text-muted-foreground hover:text-foreground"
          >
            {pending ? <Spinner label="Loading older activity" /> : "Show older"}
          </button>
        </div>
      )}
    </>
  );
}

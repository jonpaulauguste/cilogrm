/** Page sizes shared by the server queries and the client "load more" lists. */
export const FEED_PAGE_SIZE = 20;
/** Activity events (not follow requests) per page. */
export const ACTIVITY_PAGE_SIZE = 50;

/** Where older Activity starts: the oldest event's time, and its key for ties. */
export interface ActivityCursor {
  at: string;
  key: string;
}

/** Same key the database sorts ties by (public.activity). */
export function activityCursor(event: {
  at: string;
  kind: string;
  actor_id: string;
  workout_id: string | null;
}): ActivityCursor {
  return { at: event.at, key: `${event.kind}:${event.actor_id}:${event.workout_id ?? ""}` };
}

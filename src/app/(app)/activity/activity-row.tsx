import Link from "next/link";

import { Avatar } from "@/components/social/avatar";
import type { ActivityEvent } from "@/features/social/queries";
import { relativeTime } from "@/lib/relative-time";

import { RequestActions } from "./request-actions";

function describe(event: ActivityEvent) {
  switch (event.kind) {
    case "follow_request":
      return "requested to follow you.";
    case "follow":
      return "started following you.";
    case "like":
      return (
        <>
          liked your <span className="font-semibold">{event.workout_name}</span> workout.
        </>
      );
    case "comment":
      return (
        <>
          commented on <span className="font-semibold">{event.workout_name}</span>: {event.detail}
        </>
      );
  }
}

export const activityKey = (event: ActivityEvent) =>
  `${event.kind}-${event.actor_id}-${event.workout_id ?? ""}-${event.at}`;

/** One line of Activity. Shared by the server-rendered page and "Show older". */
export function ActivityRow({ event }: { event: ActivityEvent }) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <Link href={`/u/${event.username}`} className="shrink-0">
        <Avatar name={event.username} path={event.avatar_path} className="size-11" />
      </Link>
      <p className="min-w-0 flex-1 text-sm break-words">
        <Link href={`/u/${event.username}`} className="font-semibold">
          {event.username}
        </Link>{" "}
        {describe(event)}{" "}
        <time dateTime={event.at} className="text-muted-foreground">
          {relativeTime(event.at)}
        </time>
      </p>
      {event.kind === "follow_request" && <RequestActions followerId={event.actor_id} />}
    </li>
  );
}

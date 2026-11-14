import { Heart } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState } from "@/components/shell/empty-state";
import { PageTitle, TopBar } from "@/components/shell/top-bar";
import { Avatar } from "@/components/social/avatar";
import {
  getActivityEvents,
  getUnseenActivityCount,
  type ActivityEvent,
} from "@/features/social/queries";
import { requireMember } from "@/lib/auth/dal";
import { relativeTime } from "@/lib/relative-time";

import { MarkSeen } from "./mark-seen";
import { RequestActions } from "./request-actions";

export const metadata: Metadata = { title: "Activity" };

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

export default async function ActivityPage() {
  await requireMember();
  const [events, unseen] = await Promise.all([getActivityEvents(), getUnseenActivityCount()]);
  const requests = events.filter((e) => e.kind === "follow_request");
  const rest = events.filter((e) => e.kind !== "follow_request");

  const row = (event: ActivityEvent) => (
    <li
      key={`${event.kind}-${event.actor_id}-${event.workout_id ?? ""}-${event.at}`}
      className="flex items-center gap-3 py-2.5"
    >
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

  return (
    <>
      <TopBar>
        <PageTitle>Activity</PageTitle>
      </TopBar>
      <MarkSeen unseen={unseen > 0} />

      {events.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="Nothing yet"
          hint="Follow requests, likes and comments land here."
        />
      ) : (
        <div className="space-y-6 px-4">
          {/* Always first, and carded, so a request can't scroll out of sight. */}
          {requests.length > 0 && (
            <section aria-labelledby="requests" className="rounded-2xl border px-4 pt-3 pb-1">
              <h2 id="requests" className="flex items-center gap-2 text-sm font-semibold">
                Follow requests
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-foreground px-1.5 text-xs text-background tabular-nums">
                  {requests.length}
                </span>
              </h2>
              <ul className="divide-y">{requests.map(row)}</ul>
            </section>
          )}
          {rest.length > 0 && (
            <section aria-labelledby="recent">
              <h2 id="recent" className="mb-1 text-sm font-semibold text-muted-foreground">
                Recent
              </h2>
              <ul>{rest.map(row)}</ul>
            </section>
          )}
        </div>
      )}
    </>
  );
}

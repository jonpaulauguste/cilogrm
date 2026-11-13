import { Heart } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState } from "@/components/shell/empty-state";
import { PageTitle, TopBar } from "@/components/shell/top-bar";
import { Avatar } from "@/components/social/avatar";
import { getActivityEvents, type ActivityEvent } from "@/features/social/queries";
import { requireMember } from "@/lib/auth/dal";
import { relativeTime } from "@/lib/relative-time";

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
  }
}

export default async function ActivityPage() {
  await requireMember();
  const events = await getActivityEvents();
  const requests = events.filter((e) => e.kind === "follow_request");
  const rest = events.filter((e) => e.kind !== "follow_request");

  const row = (event: ActivityEvent) => (
    <li
      key={`${event.kind}-${event.actor_id}-${event.workout_id ?? ""}`}
      className="flex items-center gap-3 py-2.5"
    >
      <Link href={`/u/${event.username}`} className="shrink-0">
        <Avatar name={event.username} className="size-11" />
      </Link>
      <p className="min-w-0 flex-1 text-sm">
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

      {events.length === 0 ? (
        <EmptyState icon={Heart} title="Nothing yet" hint="Follow requests and likes land here." />
      ) : (
        <div className="space-y-6 px-4">
          {requests.length > 0 && (
            <section aria-labelledby="requests">
              <h2 id="requests" className="mb-1 text-sm font-semibold text-muted-foreground">
                Follow requests
              </h2>
              <ul>{requests.map(row)}</ul>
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

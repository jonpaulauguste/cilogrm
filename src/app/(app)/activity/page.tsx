import { Heart } from "lucide-react";
import type { Metadata } from "next";

import { EmptyState } from "@/components/shell/empty-state";
import { PageTitle, TopBar } from "@/components/shell/top-bar";
import { ACTIVITY_PAGE_SIZE, activityCursor } from "@/features/social/paging";
import { getActivityEvents, getUnseenActivityCount } from "@/features/social/queries";
import { requireMember } from "@/lib/auth/dal";

import { ActivityRow, activityKey } from "./activity-row";
import { MarkSeen } from "./mark-seen";
import { OlderActivity } from "./older-activity";

export const metadata: Metadata = { title: "Activity" };

export default async function ActivityPage() {
  await requireMember();
  const [events, unseen] = await Promise.all([getActivityEvents(), getUnseenActivityCount()]);
  const requests = events.filter((e) => e.kind === "follow_request");
  const rest = events.filter((e) => e.kind !== "follow_request");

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
              <ul className="divide-y">
                {requests.map((event) => (
                  <ActivityRow key={activityKey(event)} event={event} />
                ))}
              </ul>
            </section>
          )}
          {rest.length > 0 && (
            <section aria-labelledby="recent">
              <h2 id="recent" className="mb-1 text-sm font-semibold text-muted-foreground">
                Recent
              </h2>
              <ul>
                {rest.map((event) => (
                  <ActivityRow key={activityKey(event)} event={event} />
                ))}
              </ul>
              {rest.length === ACTIVITY_PAGE_SIZE && (
                <OlderActivity oldest={activityCursor(rest[rest.length - 1])} />
              )}
            </section>
          )}
        </div>
      )}
    </>
  );
}

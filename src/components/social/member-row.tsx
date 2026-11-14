import Link from "next/link";
import type { ReactNode } from "react";

import type { MemberResult } from "@/features/social/queries";

import { Avatar } from "./avatar";
import { FollowButton } from "./follow-button";

/**
 * One person in a list (search results, followers, following): avatar and
 * names link to their profile; the trailing slot defaults to a follow button.
 */
export function MemberRow({ member, action }: { member: MemberResult; action?: ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <Link href={`/u/${member.username}`} className="flex min-w-0 items-center gap-3">
        <Avatar name={member.username} path={member.avatar_path} className="size-11" />
        <span className="min-w-0">
          <span className="block truncate font-semibold">{member.username}</span>
          {member.display_name && (
            <span className="block truncate text-sm text-muted-foreground">
              {member.display_name}
            </span>
          )}
        </span>
      </Link>
      {action ?? (
        <FollowButton
          userId={member.id}
          status={member.follow_status}
          followsMe={member.follows_me}
        />
      )}
    </li>
  );
}

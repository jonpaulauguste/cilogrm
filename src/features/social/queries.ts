import "server-only";

import { cache } from "react";

import { createClient } from "@/lib/supabase/server";

import { FEED_PAGE_SIZE, type ActivityCursor } from "./paging";

/*
 * Social reads go through SECURITY DEFINER functions that return summaries
 * only (docs/adr/0003-social-visibility.md). Never query another member's
 * workouts or sets tables directly: RLS will (correctly) return nothing.
 */

export interface PostExercise {
  name: string;
  sets: number;
  best_weight_kg: number | null;
  best_reps: number | null;
  /** Beat everything the author had logged for this exercise before. */
  pr: boolean;
}

export interface Post {
  workout_id: string;
  author_id: string;
  username: string;
  display_name: string | null;
  name: string;
  started_at: string;
  ended_at: string;
  set_count: number;
  volume_kg: number;
  like_count: number;
  liked_by_me: boolean;
  exercises: PostExercise[];
  avatar_path: string | null;
  photo_path: string | null;
  comment_count: number;
}

/** Where the next page starts: the last post you have (ties broken by id). */
export interface FeedCursor {
  before: string;
  beforeId: string;
}

export interface FeedPage {
  posts: Post[];
  /** Null when there is nothing older. */
  next: FeedCursor | null;
}

/**
 * One page of posts, newest first: yours and approved follows' (or only
 * `authorId`'s, for a profile). Pass the previous page's `next` for older.
 */
export async function getFeed(authorId?: string, cursor?: FeedCursor): Promise<FeedPage> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("feed", {
    p_author: authorId,
    p_before: cursor?.before,
    p_before_id: cursor?.beforeId,
    p_limit: FEED_PAGE_SIZE,
  });
  if (error) throw new Error(`Failed to load feed: ${error.message}`);
  const posts = data.map((p) => ({
    ...p,
    volume_kg: Number(p.volume_kg),
    exercises: (p.exercises as unknown as PostExercise[]).map((e) => ({
      ...e,
      best_weight_kg: e.best_weight_kg === null ? null : Number(e.best_weight_kg),
    })),
  }));
  const last = posts.at(-1);
  return {
    posts,
    next:
      posts.length === FEED_PAGE_SIZE && last
        ? { before: last.ended_at, beforeId: last.workout_id }
        : null,
  };
}

export type FollowStatus = "none" | "pending" | "accepted" | "self";

export interface MemberProfile {
  id: string;
  username: string;
  display_name: string | null;
  followers: number;
  following: number;
  workouts: number;
  follow_status: FollowStatus;
  follows_me: boolean;
  can_view: boolean;
  avatar_path: string | null;
}

export const getMemberProfile = cache(async (username: string): Promise<MemberProfile | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("member_profile", { p_username: username });
  if (error) throw new Error(`Failed to load profile: ${error.message}`);
  const row = data[0];
  return row ? { ...row, follow_status: row.follow_status as FollowStatus } : null;
});

export interface MemberResult {
  id: string;
  username: string;
  display_name: string | null;
  follow_status: FollowStatus;
  follows_me: boolean;
  avatar_path: string | null;
}

export async function searchMembers(query: string): Promise<MemberResult[]> {
  const q = query.trim().slice(0, 30);
  if (!q) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_members", { p_query: q });
  if (error) throw new Error(`Search failed: ${error.message}`);
  return data.map((m) => ({ ...m, follow_status: m.follow_status as FollowStatus }));
}

export interface ActivityEvent {
  kind: "follow_request" | "follow" | "like" | "comment";
  actor_id: string;
  username: string;
  display_name: string | null;
  workout_id: string | null;
  workout_name: string | null;
  at: string;
  avatar_path: string | null;
  /** The start of the comment, for "comment" events. */
  detail: string | null;
}

/** Requests and the newest events; pass the oldest event's cursor for older ones. */
export async function getActivityEvents(before?: ActivityCursor): Promise<ActivityEvent[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("activity", {
    p_before: before?.at,
    p_before_key: before?.key,
  });
  if (error) throw new Error(`Failed to load activity: ${error.message}`);
  return data as ActivityEvent[];
}

/** Events newer than your last visit to Activity (drives the dot on the heart). */
export const getUnseenActivityCount = cache(async (): Promise<number> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("unseen_activity_count");
  // The badge is decoration: never take the whole shell down over it.
  if (error) {
    console.error("unseen_activity_count failed", { code: error.code });
    return 0;
  }
  return data ?? 0;
});

export interface Comment {
  id: string;
  author_id: string;
  username: string;
  display_name: string | null;
  avatar_path: string | null;
  body: string;
  created_at: string;
  can_delete: boolean;
}

export async function getCommentsFor(workoutId: string): Promise<Comment[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("comments_for", { p_workout_id: workoutId });
  if (error) throw new Error(`Failed to load comments: ${error.message}`);
  return data;
}

export type FollowListKind = "followers" | "following";

/**
 * A member's followers or following. Empty unless it's you or someone whose
 * follow request you've had accepted (same rule as their posts).
 */
export async function getFollowList(
  username: string,
  kind: FollowListKind,
  query = "",
): Promise<MemberResult[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("follow_list", {
    p_username: username,
    p_kind: kind,
    p_query: query.trim().slice(0, 30),
  });
  if (error) throw new Error(`Failed to load ${kind}: ${error.message}`);
  return data.map((m) => ({ ...m, follow_status: m.follow_status as FollowStatus }));
}

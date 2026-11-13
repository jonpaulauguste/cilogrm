import "server-only";

import { cache } from "react";

import { createClient } from "@/lib/supabase/server";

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
}

export async function getFeed(authorId?: string): Promise<Post[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("feed", { p_author: authorId });
  if (error) throw new Error(`Failed to load feed: ${error.message}`);
  return data.map((p) => ({
    ...p,
    volume_kg: Number(p.volume_kg),
    exercises: (p.exercises as unknown as PostExercise[]).map((e) => ({
      ...e,
      best_weight_kg: e.best_weight_kg === null ? null : Number(e.best_weight_kg),
    })),
  }));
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
  kind: "follow_request" | "follow" | "like";
  actor_id: string;
  username: string;
  display_name: string | null;
  workout_id: string | null;
  workout_name: string | null;
  at: string;
}

export async function getActivityEvents(): Promise<ActivityEvent[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("activity");
  if (error) throw new Error(`Failed to load activity: ${error.message}`);
  return data as ActivityEvent[];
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

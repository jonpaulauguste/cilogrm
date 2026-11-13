"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireMember } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

/*
 * Follow and like actions. RLS does the real enforcement (pending-only
 * requests, followee-only approval, like-only-what-you-can-see); these
 * validate input and keep the UI in sync.
 */

const uuid = z.uuid();
type Result = { ok: boolean };

/** Send a follow request (they must approve). Idempotent. */
export async function follow(userId: string): Promise<Result> {
  const me = await requireMember();
  const supabase = await createClient();
  const { error } = await supabase
    .from("follows")
    .upsert(
      { follower_id: me.id, followee_id: uuid.parse(userId) },
      { onConflict: "follower_id,followee_id", ignoreDuplicates: true },
    );
  revalidatePath("/", "layout");
  return { ok: !error };
}

/** Unfollow, or cancel a pending request. */
export async function unfollow(userId: string): Promise<Result> {
  const me = await requireMember();
  const supabase = await createClient();
  const { error } = await supabase
    .from("follows")
    .delete()
    .eq("follower_id", me.id)
    .eq("followee_id", uuid.parse(userId));
  revalidatePath("/", "layout");
  return { ok: !error };
}

/** Approve someone's request to follow you. */
export async function acceptFollower(followerId: string): Promise<Result> {
  const me = await requireMember();
  const supabase = await createClient();
  const { error } = await supabase
    .from("follows")
    .update({ status: "accepted" })
    .eq("follower_id", uuid.parse(followerId))
    .eq("followee_id", me.id);
  revalidatePath("/", "layout");
  return { ok: !error };
}

/** Decline a request, or remove an existing follower. */
export async function removeFollower(followerId: string): Promise<Result> {
  const me = await requireMember();
  const supabase = await createClient();
  const { error } = await supabase
    .from("follows")
    .delete()
    .eq("follower_id", uuid.parse(followerId))
    .eq("followee_id", me.id);
  revalidatePath("/", "layout");
  return { ok: !error };
}

/** Like or unlike a post. The client updates optimistically. */
export async function setLike(workoutId: string, liked: boolean): Promise<Result> {
  const me = await requireMember();
  const id = uuid.parse(workoutId);
  const supabase = await createClient();
  const { error } = liked
    ? await supabase
        .from("workout_likes")
        .upsert(
          { workout_id: id, user_id: me.id },
          { onConflict: "workout_id,user_id", ignoreDuplicates: true },
        )
    : await supabase.from("workout_likes").delete().eq("workout_id", id).eq("user_id", me.id);
  return { ok: !error };
}

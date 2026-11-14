"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { isOwnImagePath } from "@/features/media/paths";
import { requireMember } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

import { getCommentsFor, type Comment } from "./queries";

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

/** Opening Activity clears the dot on the heart. */
export async function markActivitySeen(): Promise<void> {
  await requireMember();
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_activity_seen");
  // The layout owns the badge, so it has to re-render.
  if (!error) revalidatePath("/", "layout");
}

// ---------------------------------------------------------------------------
// Comments
// ---------------------------------------------------------------------------

type CommentsResult = { ok: true; comments: Comment[] } | { ok: false; message: string };

/** Loaded on demand when a post's comments are opened. */
export async function loadComments(workoutId: string): Promise<CommentsResult> {
  await requireMember();
  const id = uuid.safeParse(workoutId);
  if (!id.success) return { ok: false, message: "Unknown post." };
  try {
    return { ok: true, comments: await getCommentsFor(id.data) };
  } catch {
    return { ok: false, message: "Couldn't load comments." };
  }
}

const commentBody = z.string().trim().min(1).max(500);

/** Post a comment and return the fresh list. RLS: only on posts you can see. */
export async function addComment(workoutId: string, body: string): Promise<CommentsResult> {
  await requireMember();
  const id = uuid.safeParse(workoutId);
  const text = commentBody.safeParse(body);
  if (!id.success || !text.success) return { ok: false, message: "Comments are 1–500 characters." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("workout_comments")
    .insert({ workout_id: id.data, body: text.data });
  if (error) {
    const message =
      error.hint === "rate_limited"
        ? "You're commenting a lot. Give it a few minutes."
        : "Couldn't post that. Try again.";
    return { ok: false, message };
  }
  return loadComments(id.data);
}

/** Delete your own comment, or any comment on your own post. */
export async function deleteComment(workoutId: string, commentId: string): Promise<CommentsResult> {
  await requireMember();
  const id = uuid.safeParse(workoutId);
  const comment = uuid.safeParse(commentId);
  if (!id.success || !comment.success) return { ok: false, message: "Unknown comment." };

  const supabase = await createClient();
  const { error } = await supabase.from("workout_comments").delete().eq("id", comment.data);
  if (error) return { ok: false, message: "Couldn't delete that." };
  return loadComments(id.data);
}

// ---------------------------------------------------------------------------
// Images. The browser uploads the file itself (src/features/media/upload.ts);
// these record the path, which is what makes the image appear. The previous
// file is deleted so replaced photos don't pile up in storage.
// ---------------------------------------------------------------------------

type ImageResult = { ok: true } | { ok: false; message: string };

/** Set (or clear, with null) your profile picture. */
export async function setAvatar(path: string | null): Promise<ImageResult> {
  const me = await requireMember();
  if (path !== null && !isOwnImagePath(path, me.id)) {
    return { ok: false, message: "That photo can't be used." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ avatar_path: path }).eq("id", me.id);
  if (error) return { ok: false, message: "Couldn't save your photo." };

  if (me.avatar_path && me.avatar_path !== path) {
    // Best effort: a leftover file is harmless and counted by the upload cap.
    await supabase.storage.from("avatars").remove([me.avatar_path]);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Attach a photo to one of your finished workouts, or remove it with null. */
export async function setWorkoutPhoto(
  workoutId: string,
  path: string | null,
): Promise<ImageResult> {
  const me = await requireMember();
  const id = uuid.safeParse(workoutId);
  if (!id.success || (path !== null && !isOwnImagePath(path, me.id))) {
    return { ok: false, message: "That photo can't be used." };
  }

  const supabase = await createClient();
  // RLS: this only finds the workout if it's yours.
  const { data: workout } = await supabase
    .from("workouts")
    .select("photo_path")
    .eq("id", id.data)
    .not("ended_at", "is", null)
    .maybeSingle();
  if (!workout) return { ok: false, message: "That workout wasn't found." };

  const { error } = await supabase.from("workouts").update({ photo_path: path }).eq("id", id.data);
  if (error) return { ok: false, message: "Couldn't save the photo." };

  if (workout.photo_path && workout.photo_path !== path) {
    await supabase.storage.from("workout-photos").remove([workout.photo_path]);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

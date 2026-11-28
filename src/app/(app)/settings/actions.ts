"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { BUCKETS } from "@/features/media/paths";
import { getUserId, requireMember } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { THEME_COOKIE, THEME_COOKIE_MAX_AGE, themeSchema } from "@/lib/theme";

/*
 * Server Actions are public HTTP endpoints: every one validates its input and
 * re-checks who is calling, even though the UI only shows them to members.
 */

/** Appearance. A cookie, so it also works on the sign-in screens. */
export async function setTheme(formData: FormData): Promise<void> {
  const theme = themeSchema.safeParse(formData.get("theme"));
  if (!theme.success) return;

  const cookieStore = await cookies();
  cookieStore.set(THEME_COOKIE, theme.data, {
    path: "/",
    maxAge: THEME_COOKIE_MAX_AGE,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    httpOnly: true, // only the server needs to read it
  });

  revalidatePath("/", "layout");
}

/** Display unit for weights. Stored values are always kg. */
export async function setUnits(formData: FormData): Promise<void> {
  const unit = z.enum(["kg", "lb"]).safeParse(formData.get("unit"));
  if (!unit.success) return;

  const profile = await requireMember();
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ unit_pref: unit.data })
    .eq("id", profile.id);
  if (error) throw new Error("Couldn't save units");

  revalidatePath("/", "layout");
}

/** Default rest between sets, in seconds. */
export async function setRestSeconds(formData: FormData): Promise<void> {
  const seconds = z.coerce.number().int().min(15).max(600).safeParse(formData.get("rest"));
  if (!seconds.success) return;
  const profile = await requireMember();
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ rest_seconds: seconds.data })
    .eq("id", profile.id);
  if (error) throw new Error("Couldn't save rest time");
  revalidatePath("/settings");
}

export type InviteState =
  { status: "idle" } | { status: "created"; code: string } | { status: "error"; message: string };

/** Creates a single-use invite. The plaintext code exists only in this response. */
export async function createInvite(): Promise<InviteState> {
  await requireMember();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_invite");

  if (error) {
    if (error.hint === "invite_limit") {
      return { status: "error", message: "You have 10 open invites. Wait for some to be used." };
    }
    console.error("create_invite failed", { code: error.code, hint: error.hint });
    return { status: "error", message: "Couldn't create an invite. Try again." };
  }
  return { status: "created", code: data };
}

/** AI meal estimates on/off (the disclosure sits next to the control). */
export async function setAiMealsPreference(formData: FormData): Promise<void> {
  const choice = z.enum(["on", "off"]).safeParse(formData.get("ai"));
  if (!choice.success) return;

  await requireMember();
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_ai_meals", { p_enabled: choice.data === "on" });
  if (error) throw new Error("Couldn't save that setting");
  revalidatePath("/settings");
  revalidatePath("/log/food");
}

export type DeleteAccountState = { message?: string };

/**
 * Permanently delete the caller's account and everything they own.
 *
 * The user id comes from the verified session, never from the form. The
 * database function can only delete its caller (docs/adr/0008), so there is
 * no id to tamper with. Typing "delete" guards against a stray tap; Server
 * Actions already reject cross-site posts.
 */
export async function deleteAccount(
  _prev: DeleteAccountState,
  formData: FormData,
): Promise<DeleteAccountState> {
  const userId = await getUserId();
  if (!userId) redirect("/login");

  const confirmation = String(formData.get("confirm") ?? "")
    .trim()
    .toLowerCase();
  if (confirmation !== "delete") return { message: 'Type "delete" to confirm.' };

  const supabase = await createClient();

  // Files first, while the session can still reach them: database cascades
  // don't touch Storage. If this fails we stop, rather than orphan photos
  // that nobody would be able to delete afterwards.
  for (const bucket of BUCKETS) {
    const { data: files, error } = await supabase.storage
      .from(bucket)
      .list(userId, { limit: 1000 });
    if (error) return { message: "Couldn't remove your photos. Try again." };
    if (files.length > 0) {
      const { error: removeError } = await supabase.storage
        .from(bucket)
        .remove(files.map((file) => `${userId}/${file.name}`));
      if (removeError) return { message: "Couldn't remove your photos. Try again." };
    }
  }

  const { error } = await supabase.rpc("delete_account");
  if (error) {
    console.error("delete_account failed", { code: error.code });
    return { message: "Couldn't delete your account. Try again." };
  }

  // The user no longer exists, so only the local session cookies need clearing.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login?deleted=1");
}

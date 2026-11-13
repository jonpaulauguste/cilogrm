"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";

import { requireMember } from "@/lib/auth/dal";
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

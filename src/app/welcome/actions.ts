"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { INVITE_COOKIE } from "@/features/auth/constants";
import { welcomeSchema } from "@/features/auth/schemas";
import { getUserId } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

export interface WelcomeState {
  /** Field-level messages for the form. */
  errors?: Partial<Record<"code" | "username" | "displayName" | "form", string>>;
  values?: { code?: string; username?: string; displayName?: string };
}

/**
 * Turns a signed-in Google user into a member by redeeming an invite.
 * All real enforcement happens in public.redeem_invite(); this validates for
 * friendly messages and maps database errors back onto form fields.
 */
export async function redeemInvite(_prev: WelcomeState, formData: FormData): Promise<WelcomeState> {
  if (!(await getUserId())) redirect("/login?next=/welcome");

  const raw = {
    code: String(formData.get("code") ?? ""),
    username: String(formData.get("username") ?? ""),
    displayName: String(formData.get("displayName") ?? ""),
    timeZone: String(formData.get("timeZone") ?? ""),
  };
  const values = { code: raw.code, username: raw.username, displayName: raw.displayName };

  const parsed = welcomeSchema.safeParse(raw);
  if (!parsed.success) {
    const fields = z.flattenError(parsed.error).fieldErrors;
    return {
      values,
      errors: {
        code: fields.code?.[0],
        username: fields.username?.[0],
        displayName: fields.displayName?.[0],
      },
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("redeem_invite", {
    p_code: parsed.data.code,
    p_username: parsed.data.username,
    p_display_name: parsed.data.displayName,
    p_timezone: parsed.data.timeZone,
  });

  if (error) {
    if (error.code === "23505") return { values, errors: { username: "That username is taken" } };
    if (error.hint === "invite_invalid") {
      return { values, errors: { code: "That invite is invalid or has expired" } };
    }
    if (error.hint === "already_member") redirect("/");
    console.error("redeem_invite failed", { code: error.code, hint: error.hint });
    return { values, errors: { form: "Something went wrong. Try again." } };
  }

  (await cookies()).delete(INVITE_COOKIE);
  redirect("/");
}

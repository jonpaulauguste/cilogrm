import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";

export type Profile = Tables<"profiles">;

/**
 * Data access layer: the single place pages ask "who is this?".
 *
 * `cache` dedupes within one request, so a layout and a page can both call
 * these without extra round trips. The proxy has already refreshed the
 * session; here we verify it again (defence in depth: never assume a page is
 * only reachable through the proxy).
 */
export const getUserId = cache(async (): Promise<string | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims.sub ?? null;
});

export const getProfile = cache(async (): Promise<Profile | null> => {
  const userId = await getUserId();
  if (!userId) return null;

  const supabase = await createClient();
  // RLS already limits this to the caller's own row; the filter is for clarity.
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error(`Failed to load profile: ${error.message}`);
  return data;
});

/** For member-only screens: signed out → /login, signed in but not invited → /welcome. */
export async function requireMember(): Promise<Profile> {
  const userId = await getUserId();
  if (!userId) redirect("/login");
  const profile = await getProfile();
  if (!profile) redirect("/welcome");
  return profile;
}

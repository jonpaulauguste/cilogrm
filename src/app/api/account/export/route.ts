import { NextResponse } from "next/server";

import { getUserId } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

/**
 * GET /api/account/export → everything we hold about the caller, as JSON.
 *
 * Every query runs as the signed-in member, so Row Level Security is what
 * scopes the export. The explicit filters only narrow tables where RLS also
 * shows rows *about* you that belong to someone else (likes and comments on
 * your posts). Images aren't inlined; their paths are, and the files can be
 * saved from the app.
 */
export async function GET() {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const supabase = await createClient();
  const queries = {
    profile: supabase.from("profiles").select("*").eq("id", userId),
    body_stats: supabase.from("body_stats").select("*"),
    custom_exercises: supabase.from("exercises").select("*").eq("owner_id", userId),
    routines: supabase.from("routines").select("*, routine_exercises(*)"),
    workouts: supabase.from("workouts").select("*, workout_sets(*)"),
    custom_foods: supabase.from("custom_foods").select("*"),
    food_logs: supabase.from("food_logs").select("*").order("logged_on"),
    follows: supabase.from("follows").select("*"),
    likes: supabase.from("workout_likes").select("*").eq("user_id", userId),
    comments: supabase.from("workout_comments").select("*").eq("user_id", userId),
    invites: supabase
      .from("invites")
      .select("id, max_uses, uses, expires_at, revoked_at, created_at"),
  };

  const names = Object.keys(queries) as (keyof typeof queries)[];
  const results = await Promise.all(names.map((name) => queries[name]));
  const failed = results.find((r) => r.error);
  if (failed) {
    console.error("account export failed", { code: failed.error?.code });
    return NextResponse.json({ error: "export_failed" }, { status: 500 });
  }

  const body = {
    exported_at: new Date().toISOString(),
    ...Object.fromEntries(names.map((name, i) => [name, results[i].data])),
  };

  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="cilogrm-export-${body.exported_at.slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}

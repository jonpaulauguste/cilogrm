import { NextResponse, type NextRequest } from "next/server";

import { searchUsda } from "@/features/nutrition/usda";
import { getProfile } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

/**
 * GET /api/foods/search?q=… → Food[] (members only).
 *
 * A server proxy so the USDA key never reaches the browser, results are
 * validated and cleaned in one place, and identical searches are cached.
 * The proxy middleware skips /api, so this checks membership itself.
 */
export async function GET(request: NextRequest) {
  const profile = await getProfile();
  if (!profile) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const query = (request.nextUrl.searchParams.get("q") ?? "").trim().replace(/\s+/g, " ");
  if (query.length < 2 || query.length > 60) {
    return NextResponse.json({ foods: [] });
  }

  // Per-member limit, counted in Postgres (docs/adr/0006). Fails open: if the
  // counter itself errors, a search is better than a broken food log.
  const supabase = await createClient();
  const { data: remaining } = await supabase.rpc("take_rate_limit", { p_action: "food_search" });
  if (typeof remaining === "number" && remaining < 0) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "Retry-After": "60" } },
    );
  }

  try {
    const foods = await searchUsda(query.toLowerCase());
    return NextResponse.json(
      { foods },
      // Private: responses are per-member requests, even if the data isn't.
      { headers: { "Cache-Control": "private, max-age=300" } },
    );
  } catch (error) {
    console.error("food search failed", { message: (error as Error).message });
    return NextResponse.json({ error: "search_unavailable" }, { status: 502 });
  }
}

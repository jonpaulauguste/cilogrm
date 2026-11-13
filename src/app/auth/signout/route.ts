import { NextResponse, type NextRequest } from "next/server";

import { INVITE_COOKIE } from "@/features/auth/constants";
import { createClient } from "@/lib/supabase/server";

/**
 * POST /auth/signout. POST (not GET) so a link or <img> on another site can't
 * log people out; the Origin check rejects cross-site form posts outright.
 */
export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const supabase = await createClient();
  await supabase.auth.signOut();

  // 303 turns the POST into a GET of the login page.
  const response = NextResponse.redirect(new URL("/login", request.url), 303);
  response.cookies.delete(INVITE_COOKIE);
  return response;
}

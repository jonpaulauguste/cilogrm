import { NextResponse, type NextRequest } from "next/server";

import { safeNextPath } from "@/lib/auth/redirect";
import { createClient } from "@/lib/supabase/server";

/**
 * Google → Supabase → here with `?code=`. Exchanges the one-time code (plus the
 * PKCE verifier cookie) for a session, then continues to `next`. Members land
 * where they were going; new users are sent on to /welcome by requireMember().
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"));

  if (!code) {
    // Google/Supabase report denials (e.g. "access_denied") as query params.
    return NextResponse.redirect(new URL("/login?error=cancelled", request.url));
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(new URL("/login?error=oauth", request.url));
  }

  return NextResponse.redirect(new URL(next, request.url));
}

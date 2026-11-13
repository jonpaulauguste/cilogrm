import { NextResponse, type NextRequest } from "next/server";

import { safeNextPath } from "@/lib/auth/redirect";
import { createClient } from "@/lib/supabase/server";

/**
 * GET /auth/login?next=/somewhere → 302 to Google via Supabase (PKCE).
 *
 * This is a plain link target, not a form/Server Action, on purpose: our CSP
 * has `form-action 'self'`, which would block a form submission that
 * redirects to accounts.google.com. A top-level navigation is unaffected.
 */
export async function GET(request: NextRequest) {
  const next = safeNextPath(request.nextUrl.searchParams.get("next"));
  const callback = new URL("/auth/callback", request.nextUrl.origin);
  callback.searchParams.set("next", next);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      // Supabase only honours redirect URLs on its allow-list (Auth → URL
      // Configuration), so a spoofed Host header can't send users elsewhere.
      redirectTo: callback.toString(),
      skipBrowserRedirect: true,
      queryParams: { prompt: "select_account" },
    },
  });

  if (error || !data.url) {
    return NextResponse.redirect(new URL("/login?error=oauth", request.url));
  }
  // The PKCE code verifier cookie was set on this response by the server client.
  return NextResponse.redirect(data.url);
}

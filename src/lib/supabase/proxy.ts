import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { clientEnv } from "@/lib/env/client";
import type { Database } from "@/types/database";

interface SessionResult {
  response: NextResponse;
  /** Verified user id (JWT `sub`), or null when signed out. */
  userId: string | null;
}

/**
 * Refreshes the Supabase session cookie on every request and reports who the
 * user is. Must run in the proxy: Server Components can't write cookies, so
 * without this, expired access tokens would never be rotated.
 *
 * `buildRequestHeaders` lets the caller keep its own request headers (the CSP
 * nonce) when Supabase forces the response to be rebuilt.
 */
export async function updateSession(
  request: NextRequest,
  buildRequestHeaders: () => Headers,
): Promise<SessionResult> {
  let response = NextResponse.next({ request: { headers: buildRequestHeaders() } });
  const env = clientEnv();

  const supabase = createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          // 1. Update the incoming request so Server Components see fresh tokens.
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          // 2. Rebuild the pass-through response from the updated request.
          response = NextResponse.next({ request: { headers: buildRequestHeaders() } });
          // 3. Send the new cookies (and Supabase's no-cache headers) to the browser.
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
        },
      },
    },
  );

  // getClaims() verifies the JWT signature (locally, via the project's JWKS),
  // unlike getSession(), which trusts whatever is in the cookie.
  const { data } = await supabase.auth.getClaims();
  return { response, userId: data?.claims.sub ?? null };
}

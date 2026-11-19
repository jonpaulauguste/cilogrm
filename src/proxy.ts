import { NextResponse, type NextRequest } from "next/server";

import { safeNextPath } from "@/lib/auth/redirect";
import { buildCsp, generateNonce } from "@/lib/security/csp";
import { SENTRY_INGEST_ORIGIN } from "@/lib/sentry/options";
import { updateSession } from "@/lib/supabase/proxy";

/** Routes a signed-out visitor may open. Everything else requires a session. */
const PUBLIC_PATHS = ["/login", "/auth/", "/invite/", "/privacy"];

function isPublic(pathname: string): boolean {
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p));
}

/**
 * Runs before every page render (Next 16 renamed `middleware` to `proxy`):
 *  1. attaches a fresh CSP nonce (docs/adr/0001-nonce-based-csp.md);
 *  2. refreshes the Supabase session cookie;
 *  3. sends signed-out visitors to /login (membership is checked later, in the
 *     data access layer, because it needs a database read).
 */
export async function proxy(request: NextRequest) {
  const nonce = generateNonce();
  const csp = buildCsp({
    nonce,
    isDev: process.env.NODE_ENV === "development",
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
    errorReportingOrigin: SENTRY_INGEST_ORIGIN,
  });

  // Next.js reads the nonce from the *request* CSP header during rendering.
  const buildRequestHeaders = () => {
    const headers = new Headers(request.headers);
    headers.set("x-nonce", nonce);
    headers.set("Content-Security-Policy", csp);
    return headers;
  };

  const { response, userId } = await updateSession(request, buildRequestHeaders);
  const { pathname, search } = request.nextUrl;

  let result: NextResponse = response;
  if (!userId && !isPublic(pathname)) {
    const login = new URL("/login", request.url);
    if (pathname !== "/") login.searchParams.set("next", safeNextPath(pathname + search));
    result = NextResponse.redirect(login);
  } else if (userId && pathname === "/login") {
    result = NextResponse.redirect(new URL("/", request.url));
  }

  // A redirect must still carry any refreshed (or cleared) session cookies.
  if (result !== response) {
    for (const cookie of response.cookies.getAll()) result.cookies.set(cookie);
  }
  result.headers.set("Content-Security-Policy", csp);
  return result;
}

export const config = {
  matcher: [
    {
      // Skip API routes, static assets, and generated metadata files: they
      // don't render HTML or need a session.
      source:
        "/((?!api|_next/static|_next/image|favicon.ico|icon|apple-icon|icons/|splash/|manifest.webmanifest).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};

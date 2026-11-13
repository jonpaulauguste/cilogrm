import { NextResponse, type NextRequest } from "next/server";

import { buildCsp, generateNonce } from "@/lib/security/csp";

/**
 * Runs before every page render (Next 16 renamed `middleware` to `proxy`).
 *
 * Phase 0: attach a per-request CSP nonce.
 * Phase 1: will also refresh the Supabase auth session cookie here.
 */
export function proxy(request: NextRequest) {
  const nonce = generateNonce();
  const csp = buildCsp({
    nonce,
    isDev: process.env.NODE_ENV === "development",
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
  });

  // Next.js reads the nonce from the *request* CSP header during rendering and
  // stamps it onto its own <script> tags automatically.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      // Skip API routes, static assets, and generated metadata files: they
      // don't render HTML, so they don't need a nonce.
      source:
        "/((?!api|_next/static|_next/image|favicon.ico|icon|apple-icon|icons/|manifest.webmanifest).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};

/**
 * Content Security Policy builder.
 *
 * Kept as a pure function (no `next/server` imports) so it can be unit tested
 * and reused by the proxy. See docs/adr/0001-nonce-based-csp.md for why we use
 * per-request nonces instead of static prerendering.
 */

export interface CspOptions {
  /** Per-request, unguessable value. Generate with `generateNonce()`. */
  nonce: string;
  /** Development needs `'unsafe-eval'` for React's error overlays. */
  isDev: boolean;
  /** Supabase project URL; the browser talks to it directly (REST + Realtime). */
  supabaseUrl?: string;
  /** Error reporting endpoint (Sentry ingest), which the browser posts to directly. */
  errorReportingOrigin?: string;
}

export function generateNonce(): string {
  // 128 bits of randomness from the Web Crypto API (available in Node and Edge).
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}

export function buildCsp({ nonce, isDev, supabaseUrl, errorReportingOrigin }: CspOptions): string {
  const connectSrc = ["'self'"];
  if (supabaseUrl) {
    const { origin, host } = new URL(supabaseUrl);
    // Realtime uses websockets on the same host.
    connectSrc.push(origin, `${origin.startsWith("https") ? "wss" : "ws"}://${host}`);
  }
  if (errorReportingOrigin) connectSrc.push(new URL(errorReportingOrigin).origin);

  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    // 'strict-dynamic' lets nonce'd scripts load their own chunks while
    // ignoring host allowlists, which are routinely bypassable.
    "script-src": [
      "'self'",
      `'nonce-${nonce}'`,
      "'strict-dynamic'",
      ...(isDev ? ["'unsafe-eval'"] : []),
    ],
    // Trade-off: Radix UI positions popovers with inline `style` attributes,
    // which nonces cannot cover. Style injection is far lower risk than script
    // injection, so we allow inline styles and keep scripts strict.
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "blob:", "data:"],
    "font-src": ["'self'"],
    "connect-src": connectSrc,
    "worker-src": ["'self'"],
    "manifest-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };

  const policy = Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");

  // Dev runs on plain http://localhost, where this directive just adds noise.
  return isDev ? policy : `${policy}; upgrade-insecure-requests`;
}

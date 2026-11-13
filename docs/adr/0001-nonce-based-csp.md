# ADR 0001: Nonce-based CSP over Cache Components / Partial Prerendering

- **Status:** Accepted
- **Date:** 2026-11-13

## Context

The Next.js 16 template enables `cacheComponents` and `partialPrefetching`, which serve a statically prerendered "shell" for each route.

We also want a strict Content Security Policy: only scripts carrying a per-request random nonce may run. That is the strongest practical defence against cross-site scripting (XSS).

The two conflict. A nonce must be unique per request, and a prerendered shell is built once, at build time, so its `<script>` tags can't carry one. The Next.js docs state that Partial Prerendering is incompatible with nonce-based CSP.

## Decision

- Disable Cache Components and Partial Prefetching.
- Generate a nonce per request in `src/proxy.ts`.
- Force request-time rendering for all routes by calling `await connection()` in the root layout.

## Consequences

**Positive**

- `script-src 'nonce-…' 'strict-dynamic'` with no `'unsafe-inline'` means an injected script can't run, even if an XSS bug slips through.

**Negative**

- No static shell or CDN caching for HTML. Every page view is rendered on the server.

**Why that's acceptable**

- Every meaningful page is user-specific and behind auth, so there would be little to cache anyway.
- Expected traffic (a handful of friends) is far below Vercel's free-tier limits.

**Styles**

- We allow `style-src 'unsafe-inline'`, because Radix UI positions popovers with inline `style` attributes and nonces can't cover those.
- Injecting styles is much lower risk than injecting scripts.

## Revisit if

- Next.js's experimental Subresource Integrity (hash-based CSP) becomes stable. It would allow static rendering _and_ a strict CSP.
- The app gains significant public, cacheable pages.

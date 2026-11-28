# ADR 0010: Observability, and performance budgets in CI

- **Status:** Accepted
- **Date:** 2026-11-28

## Context

Until now the app had no error reporting beyond eight `console.error` calls, no real-user performance data, and no automated check that a change didn't slow the signed-in screens down. The privacy page promised "no analytics trackers". Any monitoring has to keep the substance of that promise: nothing that identifies members or reveals what they log.

## Decision

**Errors: Sentry**, server and browser, off unless `NEXT_PUBLIC_SENTRY_DSN` is set.

- **Server:** `src/instrumentation.ts` registers Sentry and reports errors through Next's `onRequestError` hook. That covers Server Components, Route Handlers and Server Actions.
- **Browser:**
  - The error boundaries report through `reportError()`.
  - The SDK loads **once the page is idle**, not with it. Loading it eagerly added about 70 KB compressed to every screen (204 → 275 KB, measured with Lighthouse CI). Lazily, it adds about 7 KB.
  - There's no browser tracing; Speed Insights covers real-user performance.
- **Collection is off by default for everything personal** (`src/lib/sentry.ts`): no user info, cookies, headers, request bodies (which hold logged sets and meals) or query strings (search terms). An error report says what failed and where in the code.
- **Browser reports go to `/sentry-tunnel`** on our own origin.
  - The CSP stays `connect-src 'self'`, and content blockers don't drop reports.
  - Sentry's handler forwards only envelopes for our DSN, without request headers, so no cookies.
  - The proxy skips that path, so it never redirects to sign-in.
- **Source maps** upload only when `SENTRY_AUTH_TOKEN` is set (CI/Vercel), and are deleted from the build output afterwards.

**Real-user performance: Vercel Speed Insights.** It is cookieless, records Core Web Vitals, the page path and device class, and renders only on Vercel, where its same-origin endpoint exists.

**Budgets in CI (`lighthouserc.cjs`):** after the Playwright end-to-end suite, Lighthouse audits four signed-in screens three times each, using the session the E2E setup saved. Thresholds, evaluated on the median run:

- performance score ≥ 0.80;
- LCP ≤ 3.5 s, under simulated slow 4G and a mid-range phone CPU (the goal is the 2.5 s "good" line; medians vary by about a second between runs);
- TBT ≤ 400 ms and CLS ≤ 0.1;
- accessibility ≥ 0.95 and best practices ≥ 0.9;
- JavaScript ≤ 250 KB compressed per screen.

**End-to-end tests (`tests/e2e/`)** run against a production build and the local Supabase stack. Members are created through the local Auth admin API and signed in with an admin magic link, which works with only Google enabled. The setup refuses to run against anything but a local URL.

## What the budgets found on day one

- **No LCP at all on most cold loads.** Each screen faded in from `opacity: 0`, and browsers don't count fully transparent content as painted, so LCP was delayed or unrecorded. The fade now starts at 0.5.
- **The Supabase browser client and Zod shipped on every screen**, because every post's "Add photo" button statically imported the upload helper. It now loads when a photo is picked. JS per screen went from about 300 KB to about 200 KB compressed.

After both fixes, the median-run performance scores were 0.94–0.98 across the four screens locally.

**Calibrated for CI hardware.** The first CI run scored Home at 0.83 with 381 ms TBT; the same build scores 0.94–0.98 locally. GitHub's runners have slower CPUs, and Lighthouse's 4× CPU throttling multiplies the gap. So the CPU-bound budgets (performance score and TBT) are set for the runner rather than a laptop. The guard is against regressions, measured in one consistent place.

## Consequences

**Positive**

- Server and browser errors reach one place without exposing member data.
- Performance and accessibility regressions fail the pull request that causes them.
- The core flows are exercised on every PR: routine → workout → feed, follow → approve → like and comment, food logging, units.

**Negative**

- **Two more processors.** The privacy page names them and what they receive.
- **Errors before the browser SDK loads aren't reported.** Server errors are still reported, and the window is short.
- **The tunnel is a public endpoint.** Anyone can post envelopes for our DSN, which could spend the free-tier quota. Sentry's per-project rate limits cap that.
- **CI takes a few minutes longer.** The E2E job starts the local Supabase stack, builds, and runs Lighthouse twelve times.

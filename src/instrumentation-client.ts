import { sentryDataCollection } from "@/lib/sentry";

/**
 * Browser error reporting, loaded once the page is idle rather than with it:
 * the SDK is ~70 KB compressed, which would otherwise ship on every screen
 * before anything is interactive (measured with Lighthouse CI). Errors before
 * it loads are rare and, if they come from the server, already reported
 * there (src/instrumentation.ts).
 *
 * Events go to our own /sentry-tunnel route (same origin: the CSP stays
 * `connect-src 'self'` and content blockers don't drop them), which forwards
 * them to Sentry without cookies. No browser tracing: Speed Insights measures
 * real-user performance. Off without a DSN.
 */
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn && typeof window !== "undefined") {
  const load = () =>
    import("@sentry/nextjs").then((Sentry) =>
      Sentry.init({
        dsn,
        tunnel: "/sentry-tunnel",
        environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,
        dataCollection: sentryDataCollection,
      }),
    );
  if ("requestIdleCallback" in window) requestIdleCallback(() => void load(), { timeout: 5000 });
  else setTimeout(() => void load(), 2000);
}

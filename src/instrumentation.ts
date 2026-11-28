import * as Sentry from "@sentry/nextjs";

import { sentryDataCollection } from "@/lib/sentry";

/**
 * Server-side error reporting (Node and Edge runtimes). Off unless a DSN is
 * configured, so local development and CI send nothing.
 *
 * Privacy (docs/adr/0010-observability.md): no user info, cookies, headers,
 * request bodies or query strings (src/lib/sentry.ts), and a 10% trace sample. Errors carry the route and a
 * stack trace, never logged data.
 */
export async function register() {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!dsn) return;
  Sentry.init({
    dsn,
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
    dataCollection: sentryDataCollection,
    tracesSampleRate: 0.1,
  });
}

/** Errors thrown while rendering, in Route Handlers and Server Actions. */
export const onRequestError = Sentry.captureRequestError;

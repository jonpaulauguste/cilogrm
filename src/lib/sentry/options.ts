import type { Event } from "@sentry/nextjs";

/**
 * Settings shared by the browser, Node and Edge Sentry SDKs.
 *
 * Errors only reach Sentry from production builds (Vercel production and
 * preview), never from `next dev` or CI. The DSN is public by design: it can
 * only submit events, not read them.
 *
 * Privacy (docs/security.md): no user identity, cookies, headers, bodies or
 * query strings are sent, and invite codes are cut out of URLs. Members are
 * told about this on the privacy page.
 */
export const SENTRY_DSN =
  "https://320cc0dc26a4ba4701d37854a97189a7@o4512456005976064.ingest.us.sentry.io/4512456051851264";

/** Origin the browser posts events to; allowed by the CSP's connect-src. */
export const SENTRY_INGEST_ORIGIN = new URL(SENTRY_DSN).origin;

const INVITE_PATH = /\/invite\/[^/?#\s"']+/g;

/** Removes secrets that can appear in a URL path. Query strings are never collected. */
export function scrubUrl(value: string): string {
  return value.replace(INVITE_PATH, "/invite/[code]");
}

function scrubEvent<T extends Event>(event: T): T {
  if (event.request?.url) event.request.url = scrubUrl(event.request.url);
  if (event.transaction) event.transaction = scrubUrl(event.transaction);
  for (const crumb of event.breadcrumbs ?? []) {
    if (crumb.message) crumb.message = scrubUrl(crumb.message);
    for (const key of ["url", "from", "to"] as const) {
      const v: unknown = crumb.data?.[key];
      if (typeof v === "string" && crumb.data) crumb.data[key] = scrubUrl(v);
    }
  }
  return event;
}

export const sentryOptions = {
  dsn: SENTRY_DSN,
  enabled: process.env.NODE_ENV === "production",
  // Vercel exposes this to the browser too; separates preview noise from production.
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
    genAI: { inputs: false, outputs: false },
  },
  beforeSend: scrubEvent,
  beforeSendTransaction: scrubEvent,
};

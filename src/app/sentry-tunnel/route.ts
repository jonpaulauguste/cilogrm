import { POST as forward } from "@sentry/nextjs/tunnel";

/**
 * POST /sentry-tunnel: forwards browser error reports to Sentry. Sentry's
 * handler accepts only envelopes for our own DSN and forwards no request
 * headers (so no cookies). Without a DSN, reporting is off and this route
 * doesn't exist.
 */
export async function POST(request: Request): Promise<Response> {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return new Response(null, { status: 404 });
  return forward(request);
}

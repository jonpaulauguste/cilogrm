import * as Sentry from "@sentry/nextjs";

import { sentryOptions } from "@/lib/sentry/options";

/** Server-side error reporting for both runtimes (Node and Edge). */
export function register() {
  Sentry.init({ ...sentryOptions, tracesSampleRate: 0.1 });
}

// Errors thrown in Server Components, Server Actions, route handlers and the proxy.
export const onRequestError = Sentry.captureRequestError;

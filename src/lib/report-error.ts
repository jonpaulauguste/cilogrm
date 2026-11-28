/**
 * Report an error caught by an error boundary. Loads the Sentry SDK on demand
 * (see src/instrumentation-client.ts), and is a no-op without a DSN.
 */
export function reportError(error: unknown): void {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) {
    console.error(error);
    return;
  }
  void import("@sentry/nextjs").then((Sentry) => Sentry.captureException(error));
}

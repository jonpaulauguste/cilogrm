import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

/**
 * Static security headers that are the same for every response.
 * The Content-Security-Policy is per-request (it carries a nonce), so it lives
 * in src/proxy.ts instead.
 */
const securityHeaders = [
  // Force HTTPS for two years, including subdomains.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  // Don't let browsers guess content types (blocks MIME-confusion attacks).
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Legacy clickjacking defence; CSP `frame-ancestors 'none'` is the modern one.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Camera is needed for barcode scanning and food photos on our own origin only.
  {
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  // Cache Components / Partial Prerendering are intentionally OFF: static
  // shells can't carry a per-request CSP nonce. Every page here is
  // user-specific anyway. See docs/adr/0001-nonce-based-csp.md.
  poweredByHeader: false,
  experimental: {
    // Keep visited screens in the client router cache for 30s, so switching
    // back to a tab is instant (no skeleton). Mutations call revalidatePath()
    // and pull-to-refresh calls router.refresh(), both of which bypass it, so
    // you never see your own stale data. Next 15+ defaults this to 0.
    staleTimes: { dynamic: 30 },
  },
  reactStrictMode: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default withSentryConfig(nextConfig, {
  org: "jon-paul",
  project: "cilogrm",
  // Readable stack traces need source maps uploaded at build time, which needs
  // SENTRY_AUTH_TOKEN (a Vercel env var, never committed). Without it the
  // build skips the upload instead of failing, e.g. in CI and local builds.
  authToken: process.env.SENTRY_AUTH_TOKEN,
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
  widenClientFileUpload: true,
  silent: !process.env.CI,
  telemetry: false,
});

/**
 * Lighthouse CI budgets for the signed-in app. Run after the E2E suite (which
 * saves a member's session) with the production build serving on E2E_PORT:
 *
 *   pnpm e2e && pnpm start --port 3200 & pnpm lighthouse
 *
 * The session travels as a Cookie header, so Lighthouse audits the real
 * member screens rather than the sign-in page.
 */
const fs = require("node:fs");

const port = process.env.E2E_PORT ?? "3200";
const base = `http://localhost:${port}`;
const state = JSON.parse(fs.readFileSync("tests/e2e/.auth/alice.json", "utf8"));
const cookie = state.cookies.map((c) => `${c.name}=${c.value}`).join("; ");

module.exports = {
  ci: {
    collect: {
      url: [`${base}/`, `${base}/profile`, `${base}/progress`, `${base}/log/workout`],
      numberOfRuns: 3,
      chromePath: process.env.CHROME_PATH,
      settings: {
        // Mobile emulation and throttling (Lighthouse's default): the app is
        // used on phones in gyms.
        extraHeaders: JSON.stringify({ Cookie: cookie }),
        chromeFlags: "--no-sandbox --headless=new",
        // Not meaningful for an invite-only app with noindex on purpose.
        skipAudits: ["is-crawlable", "robots-txt"],
      },
    },
    assert: {
      assertions: {
        // CPU-bound scores are calibrated for GitHub's runners, whose CPUs are
        // slower than a developer laptop (Lighthouse's 4x throttling multiplies
        // the gap): the same build scores 0.94-0.98 locally, 0.83 there.
        "categories:performance": ["error", { minScore: 0.8, aggregationMethod: "median-run" }],
        "categories:accessibility": ["error", { minScore: 0.95 }],
        "categories:best-practices": ["error", { minScore: 0.9 }],
        // Under simulated slow 4G and a mid-range phone CPU. The goal is the
        // 2.5 s "good" line; 3.5 s is the regression guard, since medians of
        // the same screen vary by about a second between runs.
        "largest-contentful-paint": [
          "error",
          { maxNumericValue: 3500, aggregationMethod: "median-run" },
        ],
        "cumulative-layout-shift": [
          "error",
          { maxNumericValue: 0.1, aggregationMethod: "median-run" },
        ],
        "total-blocking-time": ["error", { maxNumericValue: 400, aggregationMethod: "median-run" }],
        // JavaScript sent to the browser for a screen, compressed.
        "resource-summary:script:size": ["error", { maxNumericValue: 250_000 }],
      },
    },
    upload: { target: "filesystem", outputDir: ".lighthouseci" },
  },
};

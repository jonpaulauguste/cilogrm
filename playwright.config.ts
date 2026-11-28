import { existsSync } from "node:fs";

import { defineConfig, devices } from "@playwright/test";

// Same .env.local the app reads (local Supabase URL and keys). CI sets the
// variables directly instead.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

/**
 * End-to-end tests against a production build and the local Supabase stack.
 *
 *   pnpm db:start && pnpm build && pnpm e2e
 *
 * Test members are created through the local Auth admin API (tests/e2e/
 * members.ts), so no Google account is involved. Never point this at a
 * hosted project: setup deletes and recreates its test users.
 */
const PORT = Number(process.env.E2E_PORT ?? 3200);
export const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false, // the flows share two members and one database
  workers: 1,
  forbidOnly: !!process.env.CI,
  // No retries: the flows share two members and build on each other's data,
  // so a retry starts from a different state. Tests wait for saved state instead.
  retries: 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  timeout: 45_000,
  use: {
    baseURL: BASE_URL,
    trace: "off",
    ...devices["iPhone 13"],
    // The installed Chromium, not WebKit: same device metrics, one browser.
    browserName: "chromium",
    defaultBrowserType: "chromium",
  },
  globalSetup: "./tests/e2e/global-setup.ts",
  webServer: {
    command: `pnpm start --port ${PORT}`,
    url: `${BASE_URL}/login`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});

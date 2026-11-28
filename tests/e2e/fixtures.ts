import { test as base, type Page } from "@playwright/test";

import { stateFile } from "./global-setup";
import type { MemberName } from "./members";

/** `as("bob")` opens a second, independently signed-in browser context. */
export const test = base.extend<{ as: (name: MemberName) => Promise<Page> }>({
  // (Playwright's fixture callback is conventionally named `use`, which the
  // React hooks lint rule mistakes for React's use().)
  as: async ({ browser }, provide) => {
    const contexts: Awaited<ReturnType<typeof browser.newContext>>[] = [];
    await provide(async (name) => {
      const context = await browser.newContext({ storageState: stateFile(name) });
      contexts.push(context);
      return context.newPage();
    });
    await Promise.all(contexts.map((c) => c.close()));
  },
});

export { expect } from "@playwright/test";

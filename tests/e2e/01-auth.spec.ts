import { expect, test } from "./fixtures";

test("signed-out visitors are sent to sign-in, keeping where they were going", async ({ page }) => {
  await page.goto("/progress");
  await expect(page).toHaveURL(/\/login\?next=%2Fprogress$/);
  await expect(page.getByRole("link", { name: /google/i })).toBeVisible();
});

test("unknown pages show the not-found screen", async ({ as }) => {
  const page = await as("alice");
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
});

import { expect, test } from "./fixtures";

test("create a custom food and log it", async ({ as }) => {
  const page = await as("bob");
  await page.goto("/log/food");
  await page.getByRole("button", { name: "Add to breakfast" }).click();
  await page.getByLabel("Search foods").fill("Test oats");
  await page
    .getByRole("button", { name: /Create/ })
    .first()
    .click();
  await page.getByLabel("Name").fill("Test oats");
  await page.locator('input[name="serving_g"]').fill("40");
  await page.locator('input[name="kcal"]').fill("150");
  await page.locator('input[name="protein"]').fill("5");
  await page.locator('input[name="carbs"]').fill("27");
  await page.locator('input[name="fat"]').fill("3");
  await page.getByRole("button", { name: "Save food" }).click();
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText("Test oats")).toBeVisible();
  await expect(page.getByText(/150/).first()).toBeVisible();
});

test("switching to pounds converts displayed weights", async ({ as }) => {
  const page = await as("alice");
  await page.goto("/settings");
  const units = page.getByRole("form", { name: "Weight units" });
  const lb = units.getByRole("button", { name: "lb" });
  await lb.click();
  // Saved once the button is pressed and no longer busy.
  await expect(lb).toHaveAttribute("aria-pressed", "true");
  await expect(lb).not.toHaveAttribute("aria-busy", "true");

  await page.goto("/profile");
  // 60 kg from the workout spec, shown in lb.
  await expect(page.getByRole("article").first()).toContainText("132.3 lb × 10");

  await page.goto("/settings");
  const kg = page.getByRole("form", { name: "Weight units" }).getByRole("button", { name: "kg" });
  await kg.click();
  await expect(kg).not.toHaveAttribute("aria-busy", "true");
});

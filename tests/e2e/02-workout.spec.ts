import { expect, test } from "./fixtures";

test("build a routine, log a workout, and see it on your profile", async ({ as }) => {
  const page = await as("alice");

  // Routine
  await page.goto("/routines/new");
  await page.getByLabel("Name").fill("Push");
  await page.getByRole("button", { name: "Add exercise" }).click();
  await page.getByLabel("Search exercises").fill("Bench Press (Barbell)");
  await page.getByRole("button", { name: /^Bench Press \(Barbell\)/ }).click();
  await page.getByRole("button", { name: "Save routine" }).click();
  await expect(page).toHaveURL(/\/log\/workout$/);

  // Workout
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page).toHaveURL(/\/workout\//);
  const weight = page.getByLabel("Set 1 weight in kg");
  await weight.fill("60");
  await page.getByLabel("Set 1 reps").fill("8");
  await page.getByRole("button", { name: "Log set 1" }).click();
  await expect(page.getByRole("button", { name: "Unlog set 1" })).toBeVisible();
  // The weight carries into the next empty set.
  await expect(page.getByLabel("Set 2 weight in kg")).toHaveValue("60");
  await page.getByRole("button", { name: "Log set 2" }).click();
  await expect(page.getByRole("timer", { name: "Rest timer" })).toBeVisible();

  await page.getByRole("button", { name: "Finish workout" }).click();
  await expect(page).toHaveURL(/\/profile$/);
  const post = page.getByRole("article").first();
  await expect(post).toContainText("Push");
  await expect(post).toContainText("Bench Press (Barbell)");
  // The best set: heaviest, then most reps (set 2 kept the routine's 10).
  await expect(post).toContainText("60 kg × 10");
});

test("invalid weights are cleaned or refused with a reason", async ({ as }) => {
  const page = await as("alice");
  await page.goto("/log/workout");
  await page.getByRole("button", { name: "Start" }).click();
  const weight = page.getByLabel("Set 1 weight in kg");
  await weight.fill("");
  await weight.pressSequentially("1.2.3");
  await expect(weight).toHaveValue("1.2");

  await weight.fill("1200");
  await page.getByRole("button", { name: "Log set 1" }).click();
  await expect(page.getByText("Weights go up to 1000 kg.")).toBeVisible();
  await expect(page.getByRole("timer")).toHaveCount(0);

  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Discard" }).click();
  await expect(page).toHaveURL(/\/log\/workout$/);
});

import { expect, test } from "./fixtures";

test("an empty workout: add and reorder exercises, survive a reload, then correct it", async ({
  as,
}) => {
  const page = await as("bob");
  await page.goto("/log/workout");
  await page.getByRole("button", { name: "Empty workout" }).click();
  await expect(page).toHaveURL(/\/workout\//);

  // Add two exercises.
  for (const name of ["Squat (Barbell)", "Deadlift (Barbell)"]) {
    await page.getByRole("button", { name: "Add exercise" }).click();
    await page.getByLabel("Search exercises").fill(name);
    await page
      .getByRole("button", { name: new RegExp(`^${name.replace(/[()]/g, "\\$&")}`) })
      .click();
  }
  const sections = page.locator("section[aria-label]");
  await expect(sections).toHaveCount(2);

  // Type without ticking, then reorder: Deadlift first.
  const squat = page.getByRole("region", { name: "Squat (Barbell)" });
  await squat.getByLabel("Set 1 weight in kg").fill("100");
  await squat.getByLabel("Set 1 reps").fill("5");
  await page.getByRole("button", { name: "Move Deadlift (Barbell) up" }).click();
  await expect(sections.first()).toHaveAttribute("aria-label", "Deadlift (Barbell)");
  await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();

  // Typed values and order are on the server, not just in this tab.
  await page.reload();
  await expect(sections.first()).toHaveAttribute("aria-label", "Deadlift (Barbell)");
  await expect(squat.getByLabel("Set 1 weight in kg")).toHaveValue("100");

  // Log the squat set, with an RPE, and remove the deadlift.
  await squat.getByLabel("Set 1 RPE").fill("8.5");
  await squat.getByRole("button", { name: "Log set 1" }).click();
  await page.getByRole("button", { name: "Remove Deadlift (Barbell)" }).click();
  await expect(sections).toHaveCount(1);
  await page.getByRole("button", { name: "Finish workout" }).click();
  await expect(page).toHaveURL(/\/profile$/);

  // Your own post opens the workout for corrections.
  const post = page.getByRole("article").first();
  await expect(post).toContainText("100 kg × 5");
  await post.getByRole("link", { name: "Workout" }).click();
  await expect(page).toHaveURL(/\/workout\//);
  await squat.getByLabel("Set 1 weight in kg").fill("105");
  await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
  await page.getByRole("link", { name: "Done" }).click();
  await expect(page.getByRole("article").first()).toContainText("105 kg × 5");
});

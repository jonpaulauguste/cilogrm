import { MEMBERS } from "./members";
import { expect, test } from "./fixtures";

test("follow, approve, then like and comment on a friend's workout", async ({ as }) => {
  const alice = await as("alice");
  const bob = await as("bob");

  // Bob finds Alice and asks to follow.
  await bob.goto(`/search?q=${MEMBERS.alice.username}`);
  await bob
    .getByRole("link", { name: new RegExp(MEMBERS.alice.username) })
    .first()
    .click();
  await bob.getByRole("button", { name: "Follow" }).click();
  await expect(bob.getByRole("button", { name: "Requested" })).toBeVisible();
  // The button updates before the server confirms; reload until the saved
  // state shows, so Alice's check below can't race the request.
  await expect(async () => {
    await bob.reload();
    await expect(bob.getByRole("button", { name: "Requested" })).toBeVisible({ timeout: 1000 });
  }).toPass();

  // Alice approves from Activity.
  await alice.goto("/activity");
  await expect(alice.getByText("requested to follow you.")).toBeVisible();
  await alice.getByRole("button", { name: "Confirm" }).click();
  // The page refreshes: the request becomes a follow.
  await expect(alice.getByText("started following you.")).toBeVisible();

  // Bob now sees Alice's workouts (logged in workout.spec) on Home.
  await bob.goto("/");
  const post = bob.getByRole("article").filter({ hasText: MEMBERS.alice.username }).first();
  await expect(post).toBeVisible();
  await post.getByRole("button", { name: "Like" }).click();
  await expect(post.getByRole("button", { name: "Unlike" })).toBeVisible();

  await post.getByRole("button", { name: /comments?$/ }).click();
  await bob.getByLabel("Add a comment").fill("Strong session!");
  await bob.getByRole("button", { name: "Post comment" }).click();
  await expect(bob.getByText("Strong session!")).toBeVisible();

  // Alice sees both in Activity.
  await alice.goto("/activity");
  await expect(alice.getByText(/liked your/)).toBeVisible();
  await expect(alice.getByText(/Strong session!/)).toBeVisible();
});

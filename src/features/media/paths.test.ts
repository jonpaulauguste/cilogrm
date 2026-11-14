import { describe, expect, it } from "vitest";

import { isBucket, isOwnImagePath, mediaUrl, newImagePath, ownerOf } from "./paths";

const alice = "aaaaaaaa-1111-4111-8111-111111111111";
const bob = "22222222-2222-4222-8222-222222222222";
const file = "33333333-3333-4333-8333-333333333333";

describe("image paths", () => {
  it("reads the owner from a well-formed path", () => {
    expect(ownerOf(`${alice}/${file}.jpg`)).toBe(alice);
  });

  it("rejects anything that could escape the owner's folder", () => {
    for (const bad of [
      `${alice}/../${bob}/${file}.jpg`,
      `${alice}/${file}.png`,
      `${alice}/${file}.jpg/extra`,
      `/${alice}/${file}.jpg`,
      `${alice}/${file}.jpg?x=1`,
      `${alice.toUpperCase()}/${file}.jpg`,
      `${file}.jpg`,
      "",
    ]) {
      expect(ownerOf(bad), bad).toBeNull();
    }
  });

  it("only accepts paths in your own folder", () => {
    expect(isOwnImagePath(`${alice}/${file}.jpg`, alice)).toBe(true);
    expect(isOwnImagePath(`${bob}/${file}.jpg`, alice)).toBe(false);
  });

  it("generates paths that pass its own validation", () => {
    const path = newImagePath(alice);
    expect(isOwnImagePath(path, alice)).toBe(true);
    expect(newImagePath(alice)).not.toBe(path);
  });

  it("knows the buckets and builds same-origin URLs", () => {
    expect(isBucket("avatars")).toBe(true);
    expect(isBucket("secrets")).toBe(false);
    expect(mediaUrl("avatars", `${alice}/${file}.jpg`)).toBe(
      `/api/media/avatars/${alice}/${file}.jpg`,
    );
  });
});

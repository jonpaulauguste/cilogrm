import { describe, expect, it } from "vitest";

import { fitWithin } from "./resize";

describe("fitWithin", () => {
  it("scales the longest edge down and keeps the aspect ratio", () => {
    expect(fitWithin({ width: 4000, height: 3000 }, 1600)).toMatchObject({
      width: 1600,
      height: 1200,
    });
    expect(fitWithin({ width: 3000, height: 4000 }, 1600)).toMatchObject({
      width: 1200,
      height: 1600,
    });
  });

  it("never upscales a small image", () => {
    expect(fitWithin({ width: 640, height: 480 }, 1600)).toMatchObject({ width: 640, height: 480 });
  });

  it("uses the whole source when not cropping", () => {
    expect(fitWithin({ width: 4000, height: 3000 }, 1600)).toMatchObject({
      sx: 0,
      sy: 0,
      sw: 4000,
      sh: 3000,
    });
  });

  it("centre-crops to a square for avatars", () => {
    expect(fitWithin({ width: 4000, height: 3000 }, 512, true)).toEqual({
      width: 512,
      height: 512,
      sx: 500,
      sy: 0,
      sw: 3000,
      sh: 3000,
    });
  });

  it("keeps a small square crop at its own size", () => {
    expect(fitWithin({ width: 300, height: 200 }, 512, true)).toMatchObject({
      width: 200,
      height: 200,
      sx: 50,
    });
  });
});

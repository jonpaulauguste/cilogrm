import { describe, expect, it } from "vitest";

import { plateStepKg, suggestNext } from "./overload";

const sets = (...pairs: [number | null, number | null, number?][]) =>
  pairs.map(([weightKg, reps, rpe]) => ({ weightKg, reps, rpe }));

describe("suggestNext", () => {
  it("adds a plate step when every working set hit the target", () => {
    expect(suggestNext(sets([80, 8], [80, 8], [80, 9]), 8)).toEqual({
      kind: "increase",
      weightKg: 82.5,
      reps: 8,
    });
  });

  it("uses a 5 lb step for members who lift in pounds", () => {
    const s = suggestNext(sets([100, 5], [100, 5]), 5, "lb");
    expect(s?.kind).toBe("increase");
    expect(s?.weightKg).toBeCloseTo(100 + plateStepKg("lb"), 2);
  });

  it("repeats the weight when some sets fell a rep short", () => {
    expect(suggestNext(sets([80, 8], [80, 7], [80, 6]), 8)).toEqual({
      kind: "repeat",
      weightKg: 80,
      reps: 8,
    });
  });

  it("repeats when the target was hit but a set was a grinder", () => {
    expect(suggestNext(sets([80, 8, 8], [80, 8, 10]), 8)?.kind).toBe("repeat");
  });

  it("deloads 10% (to a real plate) when most sets fell well short", () => {
    expect(suggestNext(sets([100, 4], [100, 5], [100, 8]), 8)).toEqual({
      kind: "deload",
      weightKg: 90,
      reps: 8,
    });
  });

  it("ignores lighter back-off sets", () => {
    expect(suggestNext(sets([100, 5], [100, 5], [70, 3]), 5)?.kind).toBe("increase");
  });

  it("has nothing to say without weighted history", () => {
    expect(suggestNext([], 8)).toBeNull();
    expect(suggestNext(sets([null, 12], [null, 10]), 10)).toBeNull();
  });
});

import { describe, expect, it } from "vitest";

import { currentStreak } from "./streak";

describe("currentStreak", () => {
  it("counts consecutive days ending today", () => {
    expect(currentStreak(["2026-11-11", "2026-11-12", "2026-11-13"], "2026-11-13")).toBe(3);
  });

  it("keeps yesterday's streak alive until today is over", () => {
    expect(currentStreak(["2026-11-11", "2026-11-12"], "2026-11-13")).toBe(2);
  });

  it("breaks on a missed day", () => {
    expect(currentStreak(["2026-11-10", "2026-11-12", "2026-11-13"], "2026-11-13")).toBe(2);
    expect(currentStreak(["2026-11-10", "2026-11-11"], "2026-11-13")).toBe(0);
  });

  it("crosses month and DST boundaries", () => {
    expect(
      currentStreak(["2026-02-28", "2026-03-01", "2026-03-08", "2026-03-07"], "2026-03-08"),
    ).toBe(2);
    expect(currentStreak(["2026-10-31", "2026-11-01"], "2026-11-01")).toBe(2);
  });

  it("is zero with no history", () => {
    expect(currentStreak([], "2026-11-13")).toBe(0);
  });
});

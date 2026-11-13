import { describe, expect, it } from "vitest";

import { buildYearGrid, intensityLevel } from "./year-grid";

describe("buildYearGrid", () => {
  it("returns 53 Sunday-first weeks ending in the week containing today", () => {
    const grid = buildYearGrid("2026-11-13"); // a Friday
    expect(grid).toHaveLength(53);
    expect(grid.every((week) => week.length === 7)).toBe(true);

    const lastWeek = grid.at(-1)!;
    expect(lastWeek[0].date).toBe("2026-11-08"); // Sunday
    expect(lastWeek[5]).toEqual({ date: "2026-11-13", future: false });
    expect(lastWeek[6]).toEqual({ date: "2026-11-14", future: true });
  });

  it("produces consecutive days with no gaps or duplicates", () => {
    const days = buildYearGrid("2026-03-31", 10).flat();
    for (let i = 1; i < days.length; i++) {
      const diff = Date.parse(days[i].date) - Date.parse(days[i - 1].date);
      expect(diff).toBe(86_400_000);
    }
  });

  it("is unaffected by daylight-saving transitions", () => {
    // US DST started 2026-03-08; a local-time implementation would skip or repeat a day.
    const dates = buildYearGrid("2026-03-14", 2)
      .flat()
      .map((d) => d.date);
    expect(dates).toContain("2026-03-08");
    expect(new Set(dates).size).toBe(14);
  });

  it("handles today being a Sunday (no future cells)", () => {
    const lastWeek = buildYearGrid("2026-11-15").at(-1)!;
    expect(lastWeek[0]).toEqual({ date: "2026-11-15", future: false });
    expect(lastWeek.slice(1).every((d) => d.future)).toBe(true);
  });

  it("rejects malformed or impossible dates", () => {
    expect(() => buildYearGrid("2026-13-01")).toThrow();
    expect(() => buildYearGrid("2026-02-30")).toThrow();
    expect(() => buildYearGrid("13/11/2026")).toThrow();
    expect(() => buildYearGrid("2026-11-13", 0)).toThrow();
  });
});

describe("intensityLevel", () => {
  it("maps counts to five shades", () => {
    expect(intensityLevel(0, 10)).toBe(0);
    expect(intensityLevel(1, 10)).toBe(1);
    expect(intensityLevel(5, 10)).toBe(2);
    expect(intensityLevel(10, 10)).toBe(4);
    expect(intensityLevel(20, 10)).toBe(4);
  });

  it("never divides by zero", () => {
    expect(intensityLevel(3, 0)).toBe(0);
  });
});

import { describe, expect, it } from "vitest";

import { formatDuration, relativeTime } from "./relative-time";

const now = new Date("2026-11-13T18:00:00Z");

describe("relativeTime", () => {
  it.each([
    ["2026-11-13T17:59:30Z", "now"],
    ["2026-11-13T17:55:00Z", "5m"],
    ["2026-11-13T15:00:00Z", "3h"],
    ["2026-11-11T18:00:00Z", "2d"],
    ["2026-10-23T18:00:00Z", "3w"],
  ])("%s → %s", (iso, expected) => {
    expect(relativeTime(iso, now)).toBe(expected);
  });

  it("falls back to a date after five weeks, with the year only when it differs", () => {
    expect(relativeTime("2026-08-02T12:00:00Z", now)).toBe("Aug 2");
    expect(relativeTime("2025-08-02T12:00:00Z", now)).toBe("Aug 2, 2025");
  });

  it("never shows negative ages for slightly-future timestamps (clock skew)", () => {
    expect(relativeTime("2026-11-13T18:00:05Z", now)).toBe("now");
  });
});

describe("formatDuration", () => {
  it("formats minutes and hours", () => {
    expect(formatDuration("2026-11-13T17:00:00Z", "2026-11-13T17:48:00Z")).toBe("48m");
    expect(formatDuration("2026-11-13T17:00:00Z", "2026-11-13T18:12:00Z")).toBe("1h 12m");
  });
});

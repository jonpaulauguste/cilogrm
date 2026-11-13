import { describe, expect, it } from "vitest";

import { todayIn } from "./dates";

describe("todayIn", () => {
  // 2026-11-14 03:30 UTC is still the evening of Nov 13 on the US east coast.
  const lateNight = new Date("2026-11-14T03:30:00Z");

  it("uses the user's timezone, not UTC", () => {
    expect(todayIn("America/New_York", lateNight)).toBe("2026-11-13");
    expect(todayIn("UTC", lateNight)).toBe("2026-11-14");
    expect(todayIn("Asia/Tokyo", lateNight)).toBe("2026-11-14");
  });

  it("rejects unknown timezones", () => {
    expect(() => todayIn("Mars/Olympus_Mons", lateNight)).toThrow(RangeError);
  });
});

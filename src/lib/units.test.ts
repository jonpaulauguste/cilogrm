import { describe, expect, it } from "vitest";

import { toDisplayWeight, toStoredKg, weightStep } from "./units";

describe("weight units", () => {
  it("shows kg unchanged and lb converted to 1 dp", () => {
    expect(toDisplayWeight(80, "kg")).toBe(80);
    expect(toDisplayWeight(100, "lb")).toBe(220.5);
    expect(toDisplayWeight(null, "lb")).toBeNull();
  });

  it("stores typed values as kg with 2 dp", () => {
    expect(toStoredKg(82.5, "kg")).toBe(82.5);
    expect(toStoredKg(225, "lb")).toBe(102.06);
  });

  it("survives a display → store round trip on common plate loads", () => {
    for (const kg of [20, 60, 100, 142.5, 180]) {
      const shown = toDisplayWeight(kg, "lb")!;
      expect(Math.abs(toStoredKg(shown, "lb") - kg)).toBeLessThan(0.05);
    }
  });

  it("steps by a common plate increment", () => {
    expect(weightStep("kg")).toBe(2.5);
    expect(weightStep("lb")).toBe(5);
  });
});

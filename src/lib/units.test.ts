import { describe, expect, it } from "vitest";

import { sanitizeWeightInput, toDisplayWeight, toStoredKg, weightStep } from "./units";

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

describe("sanitizeWeightInput", () => {
  it("keeps digits and one decimal point", () => {
    expect(sanitizeWeightInput("82.5")).toBe("82.5");
    expect(sanitizeWeightInput("1.2.3")).toBe("1.2");
    expect(sanitizeWeightInput("100")).toBe("100");
  });

  it("allows a trailing point while typing", () => {
    expect(sanitizeWeightInput("82.")).toBe("82.");
  });

  it("limits to one decimal place", () => {
    expect(sanitizeWeightInput("82.55")).toBe("82.5");
  });

  it("treats a comma as a decimal point and drops other characters", () => {
    expect(sanitizeWeightInput("82,5")).toBe("82.5");
    expect(sanitizeWeightInput("8a2 kg")).toBe("82");
  });
});

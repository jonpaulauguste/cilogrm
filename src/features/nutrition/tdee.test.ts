import { describe, expect, it } from "vitest";

import { ageFrom, bmr, cmFromFeetInches, feetInchesFromCm, suggestTargets } from "./tdee";

describe("bmr (Mifflin-St Jeor)", () => {
  it("matches the published equation", () => {
    // 10×80 + 6.25×180 − 5×30 + 5 = 1780
    expect(bmr({ heightCm: 180, weightKg: 80, age: 30, sex: "male" })).toBe(1780);
    // 10×60 + 6.25×165 − 5×30 − 161 = 1320.25
    expect(bmr({ heightCm: 165, weightKg: 60, age: 30, sex: "female" })).toBe(1320.25);
  });

  it("uses the midpoint when sex is unspecified", () => {
    expect(bmr({ heightCm: 180, weightKg: 80, age: 30, sex: "unspecified" })).toBe(1697);
  });
});

describe("suggestTargets", () => {
  const male = { heightCm: 180, weightKg: 80, age: 30, sex: "male" as const };

  it("computes maintenance from the activity factor", () => {
    const t = suggestTargets({ ...male, activity: "moderate", goal: "maintain" });
    expect(t.maintenance).toBe(2760); // 1780 × 1.55 = 2759 → nearest 10
    expect(t.kcal).toBe(2760);
  });

  it("cuts 20% and raises protein", () => {
    const t = suggestTargets({ ...male, activity: "moderate", goal: "cut" });
    expect(t.kcal).toBe(2210); // 2759 × 0.8 = 2207.2
    expect(t.protein).toBe(160); // 2.0 g/kg
  });

  it("bulks 10%", () => {
    expect(suggestTargets({ ...male, activity: "moderate", goal: "bulk" }).kcal).toBe(3030);
  });

  it("splits macros so they add back up to the calories", () => {
    const t = suggestTargets({ ...male, activity: "moderate", goal: "maintain" });
    expect(t.protein).toBe(144); // 1.8 g/kg
    expect(t.fat).toBe(77); // 25% of 2760 / 9
    expect(Math.abs(t.protein * 4 + t.carbs * 4 + t.fat * 9 - t.kcal)).toBeLessThanOrEqual(10);
  });

  it("never suggests below the safety floor", () => {
    const t = suggestTargets({
      heightCm: 150,
      weightKg: 42,
      age: 70,
      sex: "female",
      activity: "sedentary",
      goal: "cut",
    });
    expect(t.kcal).toBe(1200);
    expect(t.floored).toBe(true);
    expect(t.carbs).toBeGreaterThanOrEqual(0);
  });
});

describe("unit helpers", () => {
  it("converts feet/inches both ways", () => {
    expect(cmFromFeetInches(5, 10)).toBe(177.8);
    expect(feetInchesFromCm(177.8)).toEqual({ feet: 5, inches: 10 });
    expect(feetInchesFromCm(182.9)).toEqual({ feet: 6, inches: 0 });
  });

  it("derives age from birth year", () => {
    expect(ageFrom(1999, new Date("2026-11-14T00:00:00Z"))).toBe(27);
  });
});

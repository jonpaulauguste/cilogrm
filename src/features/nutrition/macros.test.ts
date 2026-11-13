import { describe, expect, it } from "vitest";

import { isPlausible, macrosFor, perServingToPer100, progress, sumEntries } from "./macros";
import type { Food } from "./types";

const yogurt: Food = {
  source: "usda",
  external_id: "2038865",
  custom_food_id: null,
  name: "Greek yogurt",
  brand: "Chobani",
  kcal_100: 80,
  protein_100: 8.7,
  carbs_100: 10.7,
  fat_100: 0,
  serving_g: 150,
  serving_label: "1 container",
};

describe("macrosFor", () => {
  it("scales per-100 g macros to a quantity (same rounding as the database)", () => {
    expect(macrosFor(yogurt, 150)).toEqual({ kcal: 120, protein: 13.1, carbs: 16.1, fat: 0 });
  });

  it("is zero for zero grams", () => {
    expect(macrosFor(yogurt, 0)).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
  });
});

describe("sumEntries", () => {
  it("adds entries and rounds kcal to whole numbers", () => {
    const entries = [
      { kcal: 120.4, protein_g: 13.1, carbs_g: 16.1, fat_g: 0 },
      { kcal: 450.3, protein_g: 18, carbs_g: 66, fat_g: 12.05 },
    ];
    expect(sumEntries(entries)).toEqual({ kcal: 571, protein: 31.1, carbs: 82.1, fat: 12.1 });
  });

  it("is zero for an empty day", () => {
    expect(sumEntries([])).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
  });
});

describe("perServingToPer100", () => {
  it("converts label values to per 100 g", () => {
    expect(perServingToPer100(120, 150)).toBe(80);
    expect(perServingToPer100(9, 28)).toBe(32.1);
  });

  it("rejects unusable serving sizes", () => {
    expect(perServingToPer100(100, 0)).toBeNull();
    expect(perServingToPer100(Number.NaN, 100)).toBeNull();
  });
});

describe("progress", () => {
  it("is the fraction of the target, clamped to 0–1", () => {
    expect(progress(50, 200)).toBe(0.25);
    expect(progress(300, 200)).toBe(1);
  });

  it("is zero without a target", () => {
    expect(progress(50, null)).toBe(0);
    expect(progress(50, 0)).toBe(0);
  });
});

describe("isPlausible", () => {
  it("accepts real foods", () => {
    expect(isPlausible(yogurt)).toBe(true);
    expect(isPlausible({ kcal_100: 884, protein_100: 0, carbs_100: 0, fat_100: 100 })).toBe(true); // olive oil
    expect(isPlausible({ kcal_100: 0, protein_100: 0, carbs_100: 0, fat_100: 0 })).toBe(true); // water
  });

  it("rejects impossible or inconsistent rows", () => {
    expect(isPlausible({ kcal_100: 80, protein_100: 60, carbs_100: 60, fat_100: 0 })).toBe(false);
    expect(isPlausible({ kcal_100: 1200, protein_100: 0, carbs_100: 0, fat_100: 100 })).toBe(false);
    // Energy far from 4/4/9: 467 kcal claimed vs ~474 computed is fine, 900 is not.
    expect(isPlausible({ kcal_100: 900, protein_100: 3.3, carbs_100: 70, fat_100: 20 })).toBe(
      false,
    );
    expect(isPlausible({ kcal_100: -1, protein_100: 0, carbs_100: 0, fat_100: 0 })).toBe(false);
  });
});

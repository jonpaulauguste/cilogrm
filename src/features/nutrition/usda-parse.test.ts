import { describe, expect, it } from "vitest";

import { parseUsdaFood, parseUsdaSearch, tidyCase } from "./usda-parse";

// Trimmed from real FoodData Central /foods/search responses.
const chobani = {
  fdcId: 2038865,
  description: "GREEK YOGURT",
  dataType: "Branded",
  brandOwner: "Chobani, Inc.",
  brandName: "CHOBANI",
  servingSize: 150.0,
  servingSizeUnit: "g",
  householdServingFullText: "1 CONTAINER",
  foodNutrients: [
    { nutrientNumber: "203", unitName: "G", value: 8.67 },
    { nutrientNumber: "204", unitName: "G", value: 0.0 },
    { nutrientNumber: "205", unitName: "G", value: 10.7 },
    { nutrientNumber: "208", unitName: "KCAL", value: 80.0 },
  ],
};

const foundation = {
  fdcId: 2759004,
  description: "Lunchmeat, chicken breast, sliced",
  dataType: "Foundation",
  foodMeasures: [],
  foodNutrients: [
    { nutrientNumber: "204", unitName: "G", value: 2.46 },
    { nutrientNumber: "203", unitName: "G", value: 16.4 },
    { nutrientNumber: "205", unitName: "G", value: 3.1 },
    { nutrientNumber: "957", unitName: "KCAL", value: 100 },
  ],
};

const survey = {
  fdcId: 2705964,
  description: "Chicken breast, rotisserie, skin not eaten",
  dataType: "Survey (FNDDS)",
  foodMeasures: [
    { disseminationText: "1 oz, cooked", gramWeight: 28.35 },
    { disseminationText: "1 large or thick slice", gramWeight: 85 },
  ],
  foodNutrients: [
    { nutrientNumber: "203", unitName: "G", value: 28.04 },
    { nutrientNumber: "204", unitName: "G", value: 3.57 },
    { nutrientNumber: "205", unitName: "G", value: 0 },
    { nutrientNumber: "208", unitName: "KCAL", value: 144 },
  ],
};

describe("parseUsdaFood", () => {
  it("parses a branded food with its label serving", () => {
    expect(parseUsdaFood(chobani)).toEqual({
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
    });
  });

  it("uses Atwater energy when 208 is missing (Foundation foods)", () => {
    expect(parseUsdaFood(foundation)).toMatchObject({
      kcal_100: 100,
      serving_g: null,
      brand: null,
    });
  });

  it("uses the first household measure for survey foods", () => {
    expect(parseUsdaFood(survey)).toMatchObject({
      kcal_100: 144,
      serving_g: 28.4,
      serving_label: "1 oz, cooked",
    });
  });

  it("ignores energy reported in kJ", () => {
    const kj = {
      ...foundation,
      foodNutrients: [
        ...foundation.foodNutrients.filter((n) => n.nutrientNumber !== "957"),
        { nutrientNumber: "208", unitName: "kJ", value: 418 },
      ],
    };
    // Falls back to 4/4/9: 16.4*4 + 3.1*4 + 2.46*9 = 100.1
    expect(parseUsdaFood(kj)?.kcal_100).toBe(100.1);
  });

  it("drops malformed and implausible rows", () => {
    expect(parseUsdaFood({ description: "no id" })).toBeNull();
    expect(
      parseUsdaFood({
        ...chobani,
        foodNutrients: [
          { nutrientNumber: "203", value: 3.33 },
          { nutrientNumber: "204", value: 20 },
          { nutrientNumber: "205", value: 70 },
          { nutrientNumber: "208", unitName: "KCAL", value: 900 },
        ],
      }),
    ).toBeNull();
  });
});

describe("parseUsdaSearch", () => {
  it("keeps valid rows in order and removes duplicates", () => {
    const foods = parseUsdaSearch({ foods: [chobani, survey, { ...chobani, fdcId: 1 }, "junk"] });
    expect(foods.map((f) => f.external_id)).toEqual(["2038865", "2705964"]);
  });

  it("returns nothing for an unexpected payload", () => {
    expect(parseUsdaSearch(null)).toEqual([]);
    expect(parseUsdaSearch({ error: "rate limited" })).toEqual([]);
  });
});

describe("tidyCase", () => {
  it("sentence-cases shouty text and leaves mixed case alone", () => {
    expect(tidyCase("GREEK  YOGURT")).toBe("Greek yogurt");
    expect(tidyCase("Chicken breast, sliced")).toBe("Chicken breast, sliced");
  });
});

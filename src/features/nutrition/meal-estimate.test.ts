import { describe, expect, it } from "vitest";

import { parseMealEstimate } from "./meal-estimate";

const eggs = {
  name: "eggs",
  count: 4,
  unit: "large egg",
  grams: 200,
  kcal: 288,
  protein_g: 25.1,
  carbs_g: 1.4,
  fat_g: 19.8,
};

describe("parseMealEstimate", () => {
  it("converts portion totals to per-100 g and keeps the natural serving", () => {
    const [item] = parseMealEstimate({ items: [eggs] });
    expect(item.quantity_g).toBe(200);
    expect(item.food).toMatchObject({
      source: "ai",
      external_id: null,
      custom_food_id: null,
      name: "Eggs",
      kcal_100: 144,
      protein_100: 12.6,
      carbs_100: 0.7,
      fat_100: 9.9,
      serving_g: 50,
      serving_label: "1 large egg",
    });
  });

  it("has no serving when the unit only restates the weight", () => {
    const [item] = parseMealEstimate({ items: [{ ...eggs, count: 1, unit: "serving" }] });
    expect(item.food.serving_g).toBeNull();
    expect(item.food.serving_label).toBeNull();
  });

  it("drops items whose macros can't be right", () => {
    // 100 g that claims 900 kcal from 10 g of protein.
    const impossible = { ...eggs, grams: 100, kcal: 900, protein_g: 10, carbs_g: 0, fat_g: 0 };
    expect(parseMealEstimate({ items: [impossible, eggs] })).toHaveLength(1);
  });

  it("drops malformed items instead of failing the whole meal", () => {
    const items = [{ name: "mystery" }, { ...eggs, grams: -5 }, null, "toast", eggs];
    expect(parseMealEstimate({ items })).toHaveLength(1);
  });

  it("returns nothing for an unexpected shape", () => {
    expect(parseMealEstimate(null)).toEqual([]);
    expect(parseMealEstimate({ items: "eggs" })).toEqual([]);
    expect(parseMealEstimate({})).toEqual([]);
  });

  it("caps the number of items", () => {
    const many = Array.from({ length: 40 }, () => eggs);
    expect(parseMealEstimate({ items: many })).toHaveLength(12);
  });
});

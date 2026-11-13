import { describe, expect, it } from "vitest";

import { parseTheme, themeClass } from "./theme";

describe("parseTheme", () => {
  it("accepts the three valid values", () => {
    expect(parseTheme("system")).toBe("system");
    expect(parseTheme("light")).toBe("light");
    expect(parseTheme("dark")).toBe("dark");
  });

  it("falls back to system for missing or tampered cookies", () => {
    expect(parseTheme(undefined)).toBe("system");
    expect(parseTheme("")).toBe("system");
    expect(parseTheme("DARK")).toBe("system");
    expect(parseTheme('dark" onload="alert(1)')).toBe("system");
  });
});

describe("themeClass", () => {
  it("lets the media query decide for system", () => {
    expect(themeClass("system")).toBe("");
    expect(themeClass("dark")).toBe("dark");
  });
});

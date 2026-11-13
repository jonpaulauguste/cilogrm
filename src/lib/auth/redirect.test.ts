import { describe, expect, it } from "vitest";

import { safeNextPath } from "./redirect";

describe("safeNextPath", () => {
  it("keeps same-origin paths, including query and hash", () => {
    expect(safeNextPath("/profile")).toBe("/profile");
    expect(safeNextPath("/search?q=bench#top")).toBe("/search?q=bench#top");
  });

  it.each([
    ["absolute URL", "https://evil.com"],
    ["protocol-relative", "//evil.com/login"],
    ["backslash trick", "/\\evil.com"],
    ["javascript scheme", "javascript:alert(1)"],
    ["relative path", "profile"],
    ["empty", ""],
    ["missing", null],
    ["encoded slashes", "/%2F%2Fevil.com"],
  ])("rejects %s", (_label, value) => {
    const result = safeNextPath(value);
    // The encoded case stays on our origin, which is safe; everything else falls back.
    expect(result.startsWith("/")).toBe(true);
    expect(result.startsWith("//")).toBe(false);
    expect(new URL(result, "https://cilogrm.app").origin).toBe("https://cilogrm.app");
  });

  it("uses the provided fallback", () => {
    expect(safeNextPath("https://evil.com", "/welcome")).toBe("/welcome");
  });
});

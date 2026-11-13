import { describe, expect, it } from "vitest";

import { inviteCodeSchema, usernameSchema, welcomeSchema } from "./schemas";

describe("usernameSchema", () => {
  it("normalises case and whitespace", () => {
    expect(usernameSchema.parse("  Jon.Paul_9 ")).toBe("jon.paul_9");
  });

  it.each(["ab", "a".repeat(21), "jon paul", "jón", "jon-paul"])("rejects %j", (value) => {
    expect(usernameSchema.safeParse(value).success).toBe(false);
  });
});

describe("inviteCodeSchema", () => {
  it("ignores dashes, spaces and case", () => {
    expect(inviteCodeSchema.parse("abcd-efgh-jkmn")).toBe("ABCDEFGHJKMN");
    expect(inviteCodeSchema.parse(" ABCD EFGH JKMN ")).toBe("ABCDEFGHJKMN");
  });

  it("rejects look-alike characters the generator never emits", () => {
    expect(inviteCodeSchema.safeParse("ABCD-EFGH-JKM0").success).toBe(false); // zero
    expect(inviteCodeSchema.safeParse("ABCD-EFGH-JKMO").success).toBe(false); // letter O
    expect(inviteCodeSchema.safeParse("ABCD-EFGH").success).toBe(false);
  });
});

describe("welcomeSchema", () => {
  it("falls back to a default timezone when the browser sends nonsense", () => {
    const result = welcomeSchema.parse({
      code: "ABCD-EFGH-JKMN",
      username: "jon",
      timeZone: "Mars/Olympus",
    });
    expect(result.timeZone).toBe("America/New_York");
    expect(result.displayName).toBeUndefined();
  });
});

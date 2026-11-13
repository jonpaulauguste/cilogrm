import { describe, expect, it } from "vitest";

import { parseClientEnv } from "./client";

describe("parseClientEnv", () => {
  it("accepts a valid configuration", () => {
    const env = parseClientEnv({
      NEXT_PUBLIC_SUPABASE_URL: "https://xyz.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_123",
    });
    expect(env.NEXT_PUBLIC_SUPABASE_URL).toBe("https://xyz.supabase.co");
  });

  it("fails loudly, naming the missing variable", () => {
    expect(() => parseClientEnv({ NEXT_PUBLIC_SUPABASE_URL: "https://xyz.supabase.co" })).toThrow(
      /NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY/,
    );
  });

  it("rejects a malformed URL", () => {
    expect(() =>
      parseClientEnv({
        NEXT_PUBLIC_SUPABASE_URL: "not-a-url",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "key",
      }),
    ).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
  });
});

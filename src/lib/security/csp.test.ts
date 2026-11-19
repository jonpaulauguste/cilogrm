import { describe, expect, it } from "vitest";

import { buildCsp, generateNonce } from "./csp";

function directives(csp: string): Map<string, string[]> {
  return new Map(
    csp.split(";").map((part) => {
      const [name, ...values] = part.trim().split(/\s+/);
      return [name, values] as [string, string[]];
    }),
  );
}

describe("generateNonce", () => {
  it("produces a base64 value with 128 bits of entropy", () => {
    const nonce = generateNonce();
    expect(nonce).toMatch(/^[A-Za-z0-9+/]{22}==$/);
  });

  it("is unique per call", () => {
    const nonces = new Set(Array.from({ length: 100 }, generateNonce));
    expect(nonces.size).toBe(100);
  });
});

describe("buildCsp", () => {
  it("only allows scripts carrying the request nonce in production", () => {
    const d = directives(buildCsp({ nonce: "abc", isDev: false }));
    expect(d.get("script-src")).toEqual(["'self'", "'nonce-abc'", "'strict-dynamic'"]);
    expect(d.get("script-src")).not.toContain("'unsafe-inline'");
    expect(d.get("script-src")).not.toContain("'unsafe-eval'");
  });

  it("allows eval only in development", () => {
    const d = directives(buildCsp({ nonce: "abc", isDev: true }));
    expect(d.get("script-src")).toContain("'unsafe-eval'");
    expect(d.has("upgrade-insecure-requests")).toBe(false);
  });

  it("blocks framing, plugins and base-tag hijacking", () => {
    const d = directives(buildCsp({ nonce: "abc", isDev: false }));
    expect(d.get("frame-ancestors")).toEqual(["'none'"]);
    expect(d.get("object-src")).toEqual(["'none'"]);
    expect(d.get("base-uri")).toEqual(["'self'"]);
    expect(d.has("upgrade-insecure-requests")).toBe(true);
  });

  it("permits HTTPS and secure websocket connections to the Supabase project only", () => {
    const d = directives(
      buildCsp({ nonce: "abc", isDev: false, supabaseUrl: "https://xyz.supabase.co" }),
    );
    expect(d.get("connect-src")).toEqual([
      "'self'",
      "https://xyz.supabase.co",
      "wss://xyz.supabase.co",
    ]);
  });

  it("lets the browser post error reports to the reporting origin only", () => {
    const d = directives(
      buildCsp({ nonce: "abc", isDev: false, errorReportingOrigin: "https://o1.ingest.sentry.io" }),
    );
    expect(d.get("connect-src")).toEqual(["'self'", "https://o1.ingest.sentry.io"]);
  });

  it("uses plain websockets for a local http Supabase", () => {
    const d = directives(
      buildCsp({ nonce: "abc", isDev: true, supabaseUrl: "http://127.0.0.1:54321" }),
    );
    expect(d.get("connect-src")).toContain("ws://127.0.0.1:54321");
  });
});

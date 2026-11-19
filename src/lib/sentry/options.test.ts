import { describe, expect, it } from "vitest";

import { SENTRY_INGEST_ORIGIN, scrubUrl, sentryOptions } from "./options";

describe("scrubUrl", () => {
  it("cuts invite codes out of paths and full URLs", () => {
    expect(scrubUrl("/invite/AbC123xyz")).toBe("/invite/[code]");
    expect(scrubUrl("https://cilogrm.app/invite/AbC123xyz?x=1")).toBe(
      "https://cilogrm.app/invite/[code]?x=1",
    );
    expect(scrubUrl('GET "/invite/a-b_c" failed')).toBe('GET "/invite/[code]" failed');
  });

  it("leaves other URLs alone", () => {
    expect(scrubUrl("/workout/123")).toBe("/workout/123");
    expect(scrubUrl("/invites")).toBe("/invites");
  });
});

describe("sentryOptions", () => {
  it("never sends identity, cookies, headers, bodies or query strings", () => {
    expect(sentryOptions.dataCollection).toMatchObject({
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
    });
  });

  it("is off outside production builds", () => {
    expect(sentryOptions.enabled).toBe(false); // vitest runs with NODE_ENV=test
  });

  it("scrubs URLs in error events before sending", () => {
    const event = sentryOptions.beforeSend({
      type: undefined,
      request: { url: "https://x.test/invite/secret" },
      breadcrumbs: [{ data: { url: "/invite/secret", from: "/", to: "/invite/secret" } }],
    });
    expect(event.request?.url).toBe("https://x.test/invite/[code]");
    expect(event.breadcrumbs?.[0].data).toEqual({
      url: "/invite/[code]",
      from: "/",
      to: "/invite/[code]",
    });
  });

  it("exposes the ingest origin without the key", () => {
    expect(SENTRY_INGEST_ORIGIN).toBe("https://o4512456005976064.ingest.us.sentry.io");
  });
});

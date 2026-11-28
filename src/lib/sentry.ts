/**
 * What Sentry may collect: nothing beyond the error itself. Error reports
 * carry the stack trace, route and release; never who the member is, their
 * cookies or headers, request bodies (which hold logged data), or query
 * strings (search terms). See docs/adr/0010-observability.md.
 */
export const sentryDataCollection = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [] as never[],
  urlQueryParams: false,
};

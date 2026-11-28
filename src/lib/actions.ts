/**
 * The one return shape for Server Actions that can fail in a way the user
 * should hear about. `ok: false` always carries a message that is safe to
 * show; `data` is present only when the action returns something.
 */
export type ActionResult<T = undefined> =
  ({ ok: true } & (T extends undefined ? object : { data: T })) | { ok: false; message: string };

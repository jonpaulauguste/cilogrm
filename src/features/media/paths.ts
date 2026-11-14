/*
 * Stored image paths, shared by the browser (upload), the server actions
 * (validation) and the media route (serving). An object is always
 * `<owner id>/<random uuid>.jpg`; the database CHECK constraints and storage
 * policies enforce the same shape.
 */

export const BUCKETS = ["avatars", "workout-photos"] as const;
export type Bucket = (typeof BUCKETS)[number];

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const IMAGE_PATH = new RegExp(`^(${UUID})/${UUID}\\.jpg$`);

export function isBucket(value: string): value is Bucket {
  return (BUCKETS as readonly string[]).includes(value);
}

/** The owner id if `path` is a well-formed image path, otherwise null. */
export function ownerOf(path: string): string | null {
  return IMAGE_PATH.exec(path)?.[1] ?? null;
}

export function isOwnImagePath(path: string, userId: string): boolean {
  return ownerOf(path) === userId;
}

/** A fresh, unguessable object name in the member's own folder. */
export function newImagePath(userId: string): string {
  return `${userId}/${crypto.randomUUID()}.jpg`;
}

/** Same-origin URL the app serves an image from (see /api/media). */
export function mediaUrl(bucket: Bucket, path: string): string {
  return `/api/media/${bucket}/${path}`;
}

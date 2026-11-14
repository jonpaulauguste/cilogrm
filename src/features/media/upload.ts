import { toJpeg, type JpegOptions } from "@/lib/images/resize";
import { createClient } from "@/lib/supabase/client";

import { newImagePath, type Bucket } from "./paths";

const OPTIONS: Record<Bucket, JpegOptions> = {
  avatars: { maxEdge: 512, quality: 0.85, square: true },
  // 1080px matches what phones display in the feed; about half the bytes of
  // 1600px, which is what the free storage and egress budgets are spent on.
  "workout-photos": { maxEdge: 1080, quality: 0.75 },
};

/**
 * Shrink, strip and upload a picked photo straight from the browser to
 * Supabase Storage, as the signed-in member. Going direct avoids pushing
 * megabytes through a Server Action; the bucket's size and type limits and
 * the storage policies still apply, because the browser is never trusted.
 *
 * Returns the stored path. The caller then saves it with a server action,
 * which is what makes the image visible anywhere.
 */
export async function uploadImage(bucket: Bucket, userId: string, file: Blob): Promise<string> {
  const jpeg = await toJpeg(file, OPTIONS[bucket]);
  const path = newImagePath(userId);
  const { error } = await createClient()
    .storage.from(bucket)
    .upload(path, jpeg, { contentType: "image/jpeg", cacheControl: "31536000", upsert: false });
  if (error) throw new Error(error.message);
  return path;
}

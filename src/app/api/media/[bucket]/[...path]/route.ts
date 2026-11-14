import { isBucket, ownerOf } from "@/features/media/paths";
import { getUserId } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

/**
 * GET /api/media/<bucket>/<owner>/<file>.jpg
 *
 * Serves a stored image to the signed-in member. Both buckets are private:
 * the download runs with the caller's own session, so the storage policies
 * decide who may see what (any member for avatars; the owner and approved
 * followers for workout photos). This route adds no rules of its own, which
 * keeps the authorization logic in one place (docs/adr/0007).
 *
 * Object names are random and never reused, so a response can be cached by
 * the browser forever. `private` keeps it out of shared caches.
 */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/media/[bucket]/[...path]">,
) {
  const { bucket, path } = await params;
  const objectPath = path.join("/");
  // Not found (rather than 400/403) for anything malformed: say nothing.
  if (!isBucket(bucket) || !ownerOf(objectPath)) return new Response(null, { status: 404 });
  if (!(await getUserId())) return new Response(null, { status: 401 });

  const supabase = await createClient();
  const { data, error } = await supabase.storage.from(bucket).download(objectPath);
  // Storage reports "not allowed" and "doesn't exist" the same way; so do we.
  if (error || !data) return new Response(null, { status: 404 });

  return new Response(data, {
    headers: {
      // Fixed, never taken from the upload: the bucket only accepts JPEG.
      "Content-Type": "image/jpeg",
      "Content-Length": String(data.size),
      "Cache-Control": "private, max-age=31536000, immutable",
      "Content-Disposition": "inline",
    },
  });
}

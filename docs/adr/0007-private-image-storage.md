# ADR 0007: Images live in private buckets and are served through the app

- **Status:** Accepted
- **Date:** 2026-11-15

## Context

Members can now set a profile picture and attach a photo to a workout post. Post photos must follow the same visibility rule as the post (owner and approved followers, ADR 0003). The app also runs a strict CSP with `img-src 'self'`.

Options considered:

1. **Public bucket.** Simple and CDN-cached, but anyone with a URL can view the image forever, which contradicts "private by default".
2. **Private bucket + signed URLs.** Correct, but every render mints new URLs, so the browser can never cache an image, and `img-src` has to allow the Supabase origin.
3. **Private bucket + a same-origin route that downloads as the caller.**

## Decision

Option 3. Two private buckets, `avatars` and `workout-photos`, with objects named `<owner id>/<random uuid>.jpg`.

- **Storage policies are the only authorization.** Avatars: any member. Workout photos: `private.can_view_member(owner)`. Uploads: your own folder, a well-formed name, and under a per-member object cap. Deletes: your own folder.
- **`GET /api/media/<bucket>/<path>`** downloads with the caller's session and streams the bytes. It adds no rules of its own.
- Names are random and never reused, so responses are `Cache-Control: private, max-age=31536000, immutable`.
- **Uploads go browser → Storage directly.** The image is first redrawn on a canvas (`src/lib/images/resize.ts`): resized, converted to JPEG, and stripped of EXIF/GPS. Buckets accept only `image/jpeg` under a size limit, because the browser's work can't be trusted.
- The path is then saved by a server action (`profiles.avatar_path`, `workouts.photo_path`); CHECK constraints require it to be in the owner's folder. The replaced file is deleted.

AI meal photos are a separate flow: they pass through a server action to Gemini and are never stored.

## Consequences

**Positive**

- One place decides who sees an image, and it's tested in pgTAP.
- The CSP is unchanged, and images cache in the browser.

**Negative**

- Each uncached image is a function invocation and bytes through Vercel instead of Supabase's CDN. Fine for ~30 people; at scale, move to signed URLs or image transformations.
- A failed "delete the old file" leaves an orphan. It's counted by the upload cap and removed with the account.
- Metadata stripping happens on the client. A member who bypasses the app can upload their own photo with EXIF intact; that only exposes their own data.

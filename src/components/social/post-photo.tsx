"use client";

import { ImagePlus, X } from "lucide-react";
import { useTransition } from "react";

import { Spinner } from "@/components/ui/spinner";
import { mediaUrl } from "@/features/media/paths";
import { setWorkoutPhoto } from "@/features/social/actions";

import { ImagePicker } from "./image-picker";

/**
 * A post's photo. Everyone who can see the post sees the image; the author
 * also gets "Add photo" when there isn't one, and a remove button when there is.
 */
export function PostPhoto({
  workoutId,
  path,
  ownerId,
  alt,
}: {
  workoutId: string;
  path: string | null;
  /** Set only when the viewer is the author. */
  ownerId: string | null;
  alt: string;
}) {
  const [removing, startRemoving] = useTransition();

  const image = path && (
    <div className="relative mt-3 overflow-hidden rounded-xl bg-secondary">
      {/* Authenticated route, so next/image's optimiser can't fetch it. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={mediaUrl("workout-photos", path)}
        alt={alt}
        loading="lazy"
        decoding="async"
        className="max-h-[32rem] w-full object-cover"
      />
      {ownerId && (
        <button
          type="button"
          aria-label="Remove photo"
          disabled={removing}
          onClick={() => startRemoving(async () => void (await setWorkoutPhoto(workoutId, null)))}
          className="absolute top-2 right-2 grid size-9 place-items-center rounded-full bg-background/90 disabled:opacity-60"
        >
          {removing ? <Spinner label="Removing" /> : <X className="size-4" aria-hidden />}
        </button>
      )}
    </div>
  );

  if (!ownerId || path) return image || null;

  return (
    <ImagePicker
      bucket="workout-photos"
      userId={ownerId}
      onUploaded={async (uploaded) => {
        const result = await setWorkoutPhoto(workoutId, uploaded);
        return result.ok ? null : result.message;
      }}
    >
      {({ pick, busy, error }) => (
        <div className="mt-3">
          <button
            type="button"
            onClick={pick}
            disabled={busy}
            className="flex h-10 items-center gap-2 rounded-full bg-secondary px-4 text-sm font-semibold disabled:opacity-60"
          >
            {busy ? <Spinner label="Uploading" /> : <ImagePlus className="size-4" aria-hidden />}
            {busy ? "Uploading…" : "Add photo"}
          </button>
          {error && (
            <p role="alert" className="mt-2 text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      )}
    </ImagePicker>
  );
}

"use client";

import { useId, useState, type ReactNode } from "react";

import type { Bucket } from "@/features/media/paths";

/**
 * Wraps the hidden file input every photo control needs: pick → shrink and
 * upload from the browser → hand the stored path to `onUploaded`. The render
 * prop gets `pick` (opens the chooser), `busy` and the last error.
 */
export function ImagePicker({
  bucket,
  userId,
  onUploaded,
  children,
}: {
  bucket: Bucket;
  userId: string;
  /** Save the path. Return a message to show if saving fails. */
  onUploaded: (path: string) => Promise<string | null>;
  children: (state: { pick: () => void; busy: boolean; error: string | null }) => ReactNode;
}) {
  const inputId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handle = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      // Loaded on first use: the Supabase browser client (and env validation)
      // is the largest dependency in the bundle and only this needs it, so
      // every screen showing an "Add photo" button would otherwise ship it.
      const { uploadImage } = await import("@/features/media/upload");
      const path = await uploadImage(bucket, userId, file);
      setError(await onUploaded(path));
    } catch {
      setError("Couldn't upload that photo. Try another.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <input
        id={inputId}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          void handle(e.target.files?.[0]);
          e.target.value = ""; // picking the same file again should still fire
        }}
      />
      {children({ pick: () => document.getElementById(inputId)?.click(), busy, error })}
    </>
  );
}

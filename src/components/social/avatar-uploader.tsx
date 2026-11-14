"use client";

import { Camera } from "lucide-react";
import { useTransition } from "react";

import { Spinner } from "@/components/ui/spinner";
import { setAvatar } from "@/features/social/actions";

import { Avatar } from "./avatar";
import { ImagePicker } from "./image-picker";

/** Your own avatar on your profile: tap to change it; remove it underneath. */
export function AvatarUploader({
  userId,
  username,
  path,
}: {
  userId: string;
  username: string;
  path: string | null;
}) {
  const [removing, startRemoving] = useTransition();

  return (
    <ImagePicker
      bucket="avatars"
      userId={userId}
      onUploaded={async (uploaded) => {
        const result = await setAvatar(uploaded);
        return result.ok ? null : result.message;
      }}
    >
      {({ pick, busy, error }) => (
        <div className="flex shrink-0 flex-col items-center gap-1">
          <button
            type="button"
            onClick={pick}
            disabled={busy || removing}
            aria-label={path ? "Change profile photo" : "Add a profile photo"}
            className="relative rounded-full transition-transform active:scale-95"
          >
            <Avatar name={username} path={path} className="size-20 text-2xl" />
            <span className="absolute -right-0.5 -bottom-0.5 grid size-7 place-items-center rounded-full border-2 border-background bg-foreground text-background">
              {busy ? (
                <Spinner className="size-3.5" label="Uploading" />
              ) : (
                <Camera className="size-3.5" aria-hidden />
              )}
            </span>
          </button>
          {path && !busy && (
            <button
              type="button"
              disabled={removing}
              onClick={() => startRemoving(async () => void (await setAvatar(null)))}
              className="text-xs text-muted-foreground hover:text-foreground disabled:opacity-60"
            >
              {removing ? "Removing…" : "Remove"}
            </button>
          )}
          {error && (
            <p role="alert" className="max-w-24 text-center text-xs text-destructive">
              {error}
            </p>
          )}
        </div>
      )}
    </ImagePicker>
  );
}

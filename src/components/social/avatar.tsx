import { mediaUrl } from "@/features/media/paths";
import { cn } from "@/lib/utils";

/**
 * A member's profile picture, or their initial on an ink disc until they add
 * one. Decorative: the username is always rendered next to it.
 */
export function Avatar({
  name,
  path,
  className,
}: {
  name: string;
  /** Stored avatar path (profiles.avatar_path), if any. */
  path?: string | null;
  className?: string;
}) {
  if (path) {
    return (
      // Served by our own authenticated route; next/image's optimiser fetches
      // without the member's cookies, so it couldn't load these.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={mediaUrl("avatars", path)}
        alt=""
        loading="lazy"
        decoding="async"
        className={cn("size-9 shrink-0 rounded-full bg-secondary object-cover", className)}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-full bg-foreground text-sm font-semibold text-background uppercase",
        className,
      )}
    >
      {name.slice(0, 1)}
    </span>
  );
}

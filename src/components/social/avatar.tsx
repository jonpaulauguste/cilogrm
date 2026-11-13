import { cn } from "cn";

/** Initial-letter avatar until profile pictures land (Phase 6). */
export function Avatar({ name, className }: { name: string; className?: string }) {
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

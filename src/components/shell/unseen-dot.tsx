import { cn } from "@/lib/utils";

/**
 * The red dot on the Activity heart: something happened since you last
 * looked. One of the few places colour carries meaning (DESIGN.md, "The
 * notification dot"); screen readers get it through the link's label.
 */
export function UnseenDot({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "absolute size-2.5 rounded-full bg-destructive ring-2 ring-background",
        className,
      )}
    />
  );
}

import { cn } from "@/lib/utils";

/**
 * Placeholder block shaped like the content that's loading. Pulses gently;
 * holds still under Reduce Motion. Hidden from assistive tech: the loading
 * screen announces itself once via `aria-busy` on its container.
 */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("rounded-lg bg-foreground/8 motion-safe:animate-pulse", className)}
    />
  );
}

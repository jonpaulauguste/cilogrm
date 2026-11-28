import { LoaderCircle } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Indeterminate activity indicator for buttons and refreshes. Kept spinning
 * under Reduce Motion: it's an essential status cue, not decoration.
 */
export function Spinner({ className, label = "Loading" }: { className?: string; label?: string }) {
  return (
    <LoaderCircle
      role="status"
      aria-label={label}
      className={cn("size-4 animate-spin", className)}
    />
  );
}

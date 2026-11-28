import Link from "next/link";

import { cn } from "@/lib/utils";

export interface ProfileCount {
  value: number;
  label: string;
  /** Makes the count tappable (e.g. followers → the followers list). */
  href?: string;
}

/**
 * The Instagram-style number row on a profile header. Value comes first in
 * the DOM so screen readers say "12 followers".
 */
export function ProfileCounts({
  counts,
  className,
  size = "lg",
}: {
  counts: ProfileCount[];
  className?: string;
  size?: "lg" | "md";
}) {
  return (
    <ul
      className={cn("grid flex-1 text-center", className)}
      style={{ gridTemplateColumns: `repeat(${counts.length}, minmax(0, 1fr))` }}
    >
      {counts.map(({ value, label, href }) => {
        const body = (
          <>
            <span className={cn("block font-bold tracking-tight", size === "lg" && "text-lg")}>
              {value}
            </span>
            <span className="block text-xs text-muted-foreground">{label}</span>
          </>
        );
        return (
          <li key={label}>
            {href ? (
              <Link
                href={href}
                className="block rounded-xl py-1 transition-colors hover:bg-secondary active:bg-secondary"
              >
                {body}
              </Link>
            ) : (
              <div className="py-1">{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

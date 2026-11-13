import { cn } from "cn";

import { buildYearGrid, intensityLevel } from "./year-grid";

const SHADES = [
  "bg-secondary",
  "bg-foreground/25",
  "bg-foreground/50",
  "bg-foreground/75",
  "bg-foreground",
] as const;

interface HeatmapProps {
  /** The user's local date, "YYYY-MM-DD". */
  today: string;
  /** Sets (or sessions) per ISO date. Missing dates count as rest days. */
  counts?: Record<string, number>;
}

/**
 * Year-at-a-glance consistency grid. Black & white: intensity is opacity of
 * the foreground, so it inverts correctly in dark mode with no extra tokens.
 *
 * On narrow screens it scrolls horizontally and starts at the newest week
 * (the `direction: rtl` wrapper anchors scroll to the right edge, no JS).
 */
export function Heatmap({ today, counts = {} }: HeatmapProps) {
  const weeks = buildYearGrid(today);
  const values = Object.values(counts);
  const max = values.length ? Math.max(...values) : 0;
  const activeDays = weeks.flat().filter((d) => !d.future && (counts[d.date] ?? 0) > 0).length;

  return (
    <figure className="space-y-2">
      <div className="-mx-4 [scrollbar-width:none] overflow-x-auto px-4 [direction:rtl]">
        <div
          role="img"
          aria-label={`${activeDays} training days in the last year`}
          className="inline-grid grid-flow-col grid-rows-7 gap-[3px] [direction:ltr]"
        >
          {weeks.flat().map(({ date, future }) => (
            <span
              key={date}
              className={cn(
                "size-3 rounded-[3px]",
                future ? "bg-transparent" : SHADES[intensityLevel(counts[date] ?? 0, max)],
              )}
            />
          ))}
        </div>
      </div>
      <figcaption className="flex items-center justify-end gap-1 text-xs text-muted-foreground">
        <span className="mr-1">less</span>
        {SHADES.map((shade) => (
          <span key={shade} className={cn("size-2.5 rounded-[2px]", shade)} aria-hidden />
        ))}
        <span className="ml-1">more</span>
      </figcaption>
    </figure>
  );
}

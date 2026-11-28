import { cn } from "@/lib/utils";

import { buildYearGrid, intensityLevel } from "./year-grid";

const SHADES = [
  // Empty days need to stay visible on the off-white background in daylight.
  "bg-foreground/8",
  "bg-foreground/25",
  "bg-foreground/50",
  "bg-foreground/75",
  "bg-foreground",
] as const;

/** Labelled rows, GitHub-style: only Mon / Wed / Fri, to keep it quiet. */
const WEEKDAY_LABELS = ["", "M", "", "W", "", "F", ""] as const;

const monthFormat = new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" });
const monthOf = (iso: string) => monthFormat.format(new Date(`${iso}T00:00:00Z`));

interface HeatmapProps {
  /** The user's local date, "YYYY-MM-DD". */
  today: string;
  /** Sets (or sessions) per ISO date. Missing dates count as rest days. */
  counts?: Record<string, number>;
  /**
   * Week columns to show. 26 (≈6 months) keeps cells ~11px on a phone; a full
   * 53-week year would shrink them to ~6px. The year view lives on its own
   * screen (Phase 3).
   */
  weeks?: number;
}

/**
 * Consistency grid that always fits its container: columns share the width
 * (`1fr`) and cells are square, so it scales from a phone to a desktop column
 * with no horizontal scrolling. Intensity is the foreground's opacity, so it
 * inverts correctly in dark mode.
 */
export function Heatmap({ today, counts = {}, weeks = 26 }: HeatmapProps) {
  const grid = buildYearGrid(today, weeks);
  const values = Object.values(counts);
  const max = values.length ? Math.max(...values) : 0;
  const activeDays = grid.flat().filter((d) => !d.future && (counts[d.date] ?? 0) > 0).length;

  // A month label sits over the first column that contains the 1st of that month.
  const monthStarts = grid.map((week) => week.find((d) => d.date.endsWith("-01")));
  const monthLabels = grid.map((week, i) => {
    const first = monthStarts[i];
    if (first) return monthOf(first.date);
    // Label the partial first month too, unless a new month starts right after
    // it (the two labels would collide).
    return i === 0 && !monthStarts[1] && !monthStarts[2] ? monthOf(week[0].date) : "";
  });

  return (
    <figure className="space-y-2">
      <div
        role="img"
        aria-label={`${activeDays} training days in the last ${Math.round(weeks / 4.35)} months`}
        className="grid gap-[3px]"
        style={{ gridTemplateColumns: `1rem repeat(${weeks}, minmax(0, 1fr))` }}
      >
        {/* Header row: corner + month labels (may overflow into the next columns). */}
        <span aria-hidden />
        {monthLabels.map((label, i) => (
          <span
            key={`m${i}`}
            aria-hidden
            className="h-3.5 overflow-visible text-[10px] leading-none whitespace-nowrap text-muted-foreground"
          >
            {label}
          </span>
        ))}

        {/* Seven rows: weekday label + one cell per week. */}
        {WEEKDAY_LABELS.map((dayLabel, day) => [
          <span
            key={`d${day}`}
            aria-hidden
            className="self-center text-[10px] leading-none text-muted-foreground"
          >
            {dayLabel}
          </span>,
          ...grid.map((week) => {
            const { date, future } = week[day];
            return (
              <span
                key={date}
                className={cn(
                  "aspect-square rounded-[3px]",
                  future ? "bg-transparent" : SHADES[intensityLevel(counts[date] ?? 0, max)],
                )}
              />
            );
          }),
        ])}
      </div>

      <figcaption className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          <span className="font-semibold text-foreground">{activeDays}</span> days
        </span>
        <span className="flex items-center gap-1">
          less
          {SHADES.map((shade) => (
            <span key={shade} className={cn("size-2.5 rounded-[2px]", shade)} aria-hidden />
          ))}
          more
        </span>
      </figcaption>
    </figure>
  );
}

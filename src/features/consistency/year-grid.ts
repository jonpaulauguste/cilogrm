/**
 * Builds the GitHub-style contribution grid: columns are weeks (Sunday first),
 * rows are weekdays. Works purely on ISO calendar dates ("2026-11-13") so the
 * result never shifts with the server's timezone; callers pass "today" already
 * resolved in the *user's* timezone.
 */

export interface DayCell {
  /** ISO date, e.g. "2026-11-13". */
  date: string;
  /** Days after `today` exist only to complete the final week; render them blank. */
  future: boolean;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

function parseIsoDate(iso: string): Date {
  if (!ISO_DATE.test(iso)) throw new Error(`Expected YYYY-MM-DD, got "${iso}"`);
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso) {
    throw new Error(`Invalid calendar date "${iso}"`);
  }
  return date;
}

const toIso = (date: Date) => date.toISOString().slice(0, 10);

/**
 * @param today  the user's current local date
 * @param weeks  number of week columns to show (53 covers a full year)
 */
export function buildYearGrid(today: string, weeks = 53): DayCell[][] {
  if (!Number.isInteger(weeks) || weeks < 1) throw new Error("weeks must be a positive integer");

  const end = parseIsoDate(today);
  // Sunday of the current week, then step back to the first column's Sunday.
  const currentSunday = end.getTime() - end.getUTCDay() * DAY_MS;
  const firstSunday = currentSunday - (weeks - 1) * 7 * DAY_MS;

  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const time = firstSunday + (w * 7 + d) * DAY_MS;
      return { date: toIso(new Date(time)), future: time > end.getTime() };
    }),
  );
}

/** Maps a day's activity count to one of five shades (0 = none). */
export function intensityLevel(count: number, max: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0 || max <= 0) return 0;
  const ratio = Math.min(count / max, 1);
  return Math.max(1, Math.ceil(ratio * 4)) as 1 | 2 | 3 | 4;
}

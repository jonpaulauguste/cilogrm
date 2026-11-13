const DAY_MS = 86_400_000;
const toTime = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

/**
 * Consecutive training days ending today, or ending yesterday (today isn't
 * over yet, so not having trained *yet* doesn't break the streak).
 *
 * @param days  ISO dates with at least one logged set, any order, in the
 *              member's timezone (as returned by activity_by_day)
 * @param today the member's current local date
 */
export function currentStreak(days: Iterable<string>, today: string): number {
  const trained = new Set(days);
  let cursor = toTime(today);
  if (!trained.has(today)) cursor -= DAY_MS; // grace for today

  let streak = 0;
  while (trained.has(new Date(cursor).toISOString().slice(0, 10))) {
    streak += 1;
    cursor -= DAY_MS;
  }
  return streak;
}

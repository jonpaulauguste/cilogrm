/**
 * The calendar date ("YYYY-MM-DD") right now in a given IANA timezone.
 *
 * "Which day is it" must come from the *user's* timezone, not the server's
 * (Vercel runs in UTC), or an 11pm workout lands on tomorrow's heatmap square.
 */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Until profiles exist (Phase 1), fall back to a fixed zone. */
export const DEFAULT_TIME_ZONE = "America/New_York";

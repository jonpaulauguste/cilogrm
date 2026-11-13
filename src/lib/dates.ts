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

/** Calendar arithmetic on ISO dates ("YYYY-MM-DD"), immune to DST. */
export function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

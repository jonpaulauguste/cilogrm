/*
 * Pure maths for the progress chart: which sessions were records, and how
 * values map onto the plot. No React, so it's cheap to unit test.
 */

export interface Session {
  workout_id: string;
  /** Calendar day ("YYYY-MM-DD") in the member's timezone. */
  day: string;
  sets: number;
  best_weight_kg: number | null;
  best_reps: number | null;
  max_reps: number | null;
  est_1rm_kg: number | null;
  volume_kg: number;
}

export type Metric = "best" | "e1rm" | "volume" | "reps";

/** The number a session contributes for a metric, or null if it has none. */
export function metricValue(session: Session, metric: Metric): number | null {
  switch (metric) {
    case "best":
      return session.best_weight_kg && session.best_weight_kg > 0 ? session.best_weight_kg : null;
    case "e1rm":
      return session.est_1rm_kg;
    case "volume":
      return session.volume_kg > 0 ? session.volume_kg : null;
    case "reps":
      return session.max_reps && session.max_reps > 0 ? session.max_reps : null;
  }
}

export interface Point {
  workout_id: string;
  day: string;
  value: number;
  /** Strictly beat every earlier session. The first session is a baseline. */
  record: boolean;
}

/** Sessions (oldest first) → plottable points, with records marked. */
export function toPoints(sessions: Session[], metric: Metric): Point[] {
  const points: Point[] = [];
  let best = -Infinity;
  for (const session of sessions) {
    const value = metricValue(session, metric);
    if (value === null) continue;
    points.push({
      workout_id: session.workout_id,
      day: session.day,
      value,
      record: points.length > 0 && value > best,
    });
    best = Math.max(best, value);
  }
  return points;
}

/**
 * A y-axis range with round tick values. Doesn't start at zero: a lift moving
 * from 100 to 105 kg should be visible, and a line chart encodes position,
 * not length, so a truncated axis isn't misleading the way it is for bars.
 */
export function niceScale(
  values: number[],
  targetTicks = 4,
): { min: number; max: number; ticks: number[] } {
  if (values.length === 0) return { min: 0, max: 1, ticks: [0, 1] };
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  // A flat series still needs some height to draw in.
  const span = hi - lo || Math.max(Math.abs(hi) * 0.1, 1);
  const rough = span / targetTicks;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step =
    [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= rough) ?? magnitude * 10;
  const min = Math.max(0, Math.floor((lo - span * 0.05) / step) * step);
  const max = Math.ceil((hi + span * 0.05) / step) * step;
  const ticks: number[] = [];
  // Multiply rather than accumulate, so 2.5 steps don't drift in floating point.
  for (let i = 0; min + i * step <= max + step / 1000; i++) {
    ticks.push(Math.round((min + i * step) * 1000) / 1000);
  }
  return { min, max, ticks };
}

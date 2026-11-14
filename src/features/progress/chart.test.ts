import { describe, expect, it } from "vitest";

import { metricValue, niceScale, toPoints, type Session } from "./chart";

const session = (day: string, over: Partial<Session> = {}): Session => ({
  workout_id: day,
  day,
  sets: 3,
  best_weight_kg: 100,
  best_reps: 5,
  max_reps: 5,
  est_1rm_kg: 116.67,
  volume_kg: 1500,
  ...over,
});

describe("metricValue", () => {
  it("treats a missing or zero weight as no data", () => {
    expect(metricValue(session("d", { best_weight_kg: null }), "best")).toBeNull();
    expect(metricValue(session("d", { best_weight_kg: 0 }), "best")).toBeNull();
    expect(metricValue(session("d"), "best")).toBe(100);
  });

  it("reads reps for bodyweight exercises", () => {
    expect(metricValue(session("d", { max_reps: 12 }), "reps")).toBe(12);
  });
});

describe("toPoints", () => {
  it("marks only sessions that beat everything before them", () => {
    const points = toPoints(
      [
        session("2026-01-01", { best_weight_kg: 100 }),
        session("2026-01-08", { best_weight_kg: 105 }),
        session("2026-01-15", { best_weight_kg: 105 }), // equal is not a record
        session("2026-01-22", { best_weight_kg: 102.5 }),
        session("2026-01-29", { best_weight_kg: 110 }),
      ],
      "best",
    );
    expect(points.map((p) => p.record)).toEqual([false, true, false, false, true]);
  });

  it("never calls the first session a record", () => {
    expect(toPoints([session("2026-01-01")], "best")[0].record).toBe(false);
  });

  it("skips sessions with no value for the metric", () => {
    const points = toPoints(
      [session("2026-01-01", { est_1rm_kg: null }), session("2026-01-08")],
      "e1rm",
    );
    expect(points).toHaveLength(1);
    expect(points[0].record).toBe(false);
  });
});

describe("niceScale", () => {
  it("brackets the data with round ticks", () => {
    const { min, max, ticks } = niceScale([100, 102.5, 110]);
    expect(min).toBeLessThanOrEqual(100);
    expect(max).toBeGreaterThanOrEqual(110);
    expect(ticks[0]).toBe(min);
    expect(ticks.at(-1)).toBe(max);
    expect(ticks.every((t) => Number.isInteger(t * 2))).toBe(true);
  });

  it("gives a flat series some height", () => {
    const { min, max } = niceScale([80, 80, 80]);
    expect(max).toBeGreaterThan(min);
  });

  it("never goes below zero", () => {
    expect(niceScale([1, 2, 30]).min).toBe(0);
  });

  it("copes with no data", () => {
    expect(niceScale([])).toEqual({ min: 0, max: 1, ticks: [0, 1] });
  });
});

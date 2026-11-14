"use client";

import { useId, useState } from "react";

import { SlidingSegments, type SegmentChoice } from "@/components/ui/sliding-segments";
import { toDisplayWeight, type WeightUnit } from "@/lib/units";

import { niceScale, toPoints, type Metric, type Session } from "./chart";

const number = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });
const dayFormat = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC", // `day` is a calendar day, not an instant
});
const shortDay = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });
const asDate = (day: string) => new Date(`${day}T00:00:00Z`);

const WEIGHTED: SegmentChoice<Metric>[] = [
  { value: "best", label: "Best set" },
  { value: "e1rm", label: "Est. 1RM" },
  { value: "volume", label: "Volume" },
];

// Plot geometry in viewBox units; the SVG scales to its container's width.
const W = 340;
const H = 190;
const PAD = { top: 12, right: 12, bottom: 22, left: 38 };

/**
 * One exercise over time: a single ink line, one point per session, records
 * drawn as filled dots. Tap or hover a session to read its value; the
 * headline shows the latest session until you do. Strictly one series and
 * one axis, so there's no legend: the selected metric names it.
 */
export function ProgressChart({
  sessions,
  unit,
  bodyweight,
}: {
  sessions: Session[];
  unit: WeightUnit;
  bodyweight: boolean;
}) {
  const [metric, setMetric] = useState<Metric>(bodyweight ? "reps" : "best");
  const [selected, setSelected] = useState<number | null>(null);
  const titleId = useId();

  const isWeight = metric !== "reps";
  const display = (value: number) => (isWeight ? (toDisplayWeight(value, unit) ?? 0) : value);
  const points = toPoints(sessions, metric).map((p) => ({ ...p, value: display(p.value) }));
  const suffix = isWeight ? unit : "reps";

  if (points.length === 0) {
    return <p className="py-10 text-center text-sm text-muted-foreground">Nothing to plot yet.</p>;
  }

  const scale = niceScale(points.map((p) => p.value));
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  // Sessions are evenly spaced (by order, not by date): a two-week break
  // shouldn't flatten everything else into a corner of a phone screen.
  const x = (i: number) =>
    PAD.left + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
  const y = (value: number) =>
    PAD.top + innerH - ((value - scale.min) / (scale.max - scale.min)) * innerH;

  const active = selected !== null && selected < points.length ? selected : points.length - 1;
  const current = points[active];
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(p.value)}`).join(" ");
  const records = points.filter((p) => p.record).length;

  const select = (clientX: number, target: SVGSVGElement) => {
    const box = target.getBoundingClientRect();
    const px = ((clientX - box.left) / box.width) * W;
    let nearest = 0;
    for (let i = 1; i < points.length; i++) {
      if (Math.abs(x(i) - px) < Math.abs(x(nearest) - px)) nearest = i;
    }
    setSelected(nearest);
  };

  return (
    <div>
      {!bodyweight && (
        <SlidingSegments
          label="Metric"
          options={WEIGHTED}
          value={metric}
          onChange={(next) => {
            setMetric(next);
            setSelected(null);
          }}
        />
      )}

      <div className="mt-4 flex items-end justify-between gap-3" aria-live="polite">
        <p id={titleId}>
          <span className="text-3xl font-bold tracking-tight tabular-nums">
            {number.format(current.value)}
          </span>{" "}
          <span className="text-sm text-muted-foreground">{suffix}</span>
          {current.record && (
            <span className="ml-2 rounded-full bg-foreground px-2 py-0.5 align-middle text-xs font-semibold text-background">
              PR
            </span>
          )}
        </p>
        <p className="text-sm text-muted-foreground">
          <time dateTime={current.day}>{dayFormat.format(asDate(current.day))}</time>
        </p>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-labelledby={titleId}
        className="mt-2 w-full touch-pan-y select-none"
        onPointerMove={(e) => select(e.clientX, e.currentTarget)}
        onPointerDown={(e) => select(e.clientX, e.currentTarget)}
        onPointerLeave={(e) => e.pointerType === "mouse" && setSelected(null)}
      >
        {scale.ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y(tick)}
              y2={y(tick)}
              className="stroke-border"
              strokeWidth={1}
            />
            <text
              x={PAD.left - 6}
              y={y(tick)}
              textAnchor="end"
              dominantBaseline="middle"
              className="fill-muted-foreground text-[10px] tabular-nums"
            >
              {number.format(tick)}
            </text>
          </g>
        ))}

        {/* Crosshair for the session being read. */}
        <line
          x1={x(active)}
          x2={x(active)}
          y1={PAD.top}
          y2={PAD.top + innerH}
          className="stroke-foreground/25"
          strokeWidth={1}
        />

        <path
          d={path}
          fill="none"
          className="stroke-foreground"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {points.map((p, i) => (
          <circle
            key={p.workout_id}
            cx={x(i)}
            cy={y(p.value)}
            // Records are filled; ordinary sessions are hollow. Form, not hue.
            r={i === active ? 5 : p.record ? 4 : 3}
            className={p.record || i === active ? "fill-foreground" : "fill-background"}
            stroke="currentColor"
            strokeWidth={2}
          />
        ))}

        <text x={x(0)} y={H - 6} textAnchor="start" className="fill-muted-foreground text-[10px]">
          {shortDay.format(asDate(points[0].day))}
        </text>
        {points.length > 1 && (
          <text
            x={x(points.length - 1)}
            y={H - 6}
            textAnchor="end"
            className="fill-muted-foreground text-[10px]"
          >
            {shortDay.format(asDate(points.at(-1)!.day))}
          </text>
        )}
      </svg>

      <p className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
        <span>
          <span className="font-semibold text-foreground tabular-nums">{points.length}</span>{" "}
          {points.length === 1 ? "session" : "sessions"}
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-2 rounded-full bg-foreground" />
          <span className="font-semibold text-foreground tabular-nums">{records}</span>{" "}
          {records === 1 ? "record" : "records"}
        </span>
      </p>

      {/* The same data as a table, for screen readers and anyone who prefers it. */}
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-semibold">All sessions</summary>
        <table className="mt-2 w-full tabular-nums">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="py-1 font-normal">
                Date
              </th>
              <th scope="col" className="py-1 text-right font-normal">
                {suffix}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {[...points].reverse().map((p) => (
              <tr key={p.workout_id}>
                <td className="py-1.5">{dayFormat.format(asDate(p.day))}</td>
                <td className="py-1.5 text-right font-semibold">
                  {number.format(p.value)}
                  {p.record && <span className="ml-1.5 text-xs">PR</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

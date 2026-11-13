"use client";

import { useFormStatus } from "react-dom";

/**
 * The raised "pill" behind the selected segment. One element that slides
 * between options (instead of each button painting its own background), so
 * switching reads as motion, like iOS. Moves on tap, before the server
 * confirms (optimistic), and snaps instead of sliding under Reduce Motion.
 */
export function SegmentThumb({
  name,
  values,
  current,
}: {
  name: string;
  values: readonly string[];
  current: string;
}) {
  const { pending, data } = useFormStatus();
  const target = pending ? String(data?.get(name) ?? current) : current;
  const index = Math.max(values.indexOf(target), 0);
  const count = values.length;

  return (
    <span
      aria-hidden
      className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-xl bg-raised shadow-[0_1px_3px_rgb(0_0_0/0.12)] motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out-expo"
      style={{
        // p-1 (0.25rem each side) and gap-1 (0.25rem between segments).
        width: `calc((100% - 0.5rem - ${count - 1} * 0.25rem) / ${count})`,
        transform: `translateX(calc(${index} * (100% + 0.25rem)))`,
      }}
    />
  );
}

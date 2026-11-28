"use client";

import { useId, type KeyboardEvent } from "react";

import { cn } from "@/lib/utils";

export interface SegmentChoice<T extends string> {
  value: T;
  label: string;
}

/**
 * Client-side segmented control (a radio group) with a pill that slides to
 * the selected option. The server-form version is <SegmentedForm>; both use
 * the same motion so every toggle in the app feels the same.
 */
export function SlidingSegments<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly SegmentChoice<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const id = useId();
  const index = Math.max(
    options.findIndex((o) => o.value === value),
    0,
  );
  const count = options.length;

  // Arrow keys move the selection (WAI-ARIA radio group pattern).
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const step = e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1;
    const next = options[(index + step + count) % count];
    onChange(next.value);
    document.getElementById(`${id}-${next.value}`)?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className="relative grid gap-1 rounded-2xl bg-secondary p-1"
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-xl bg-raised shadow-[0_1px_3px_rgb(0_0_0/0.12)] motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out-expo"
        style={{
          width: `calc((100% - 0.5rem - ${count - 1} * 0.25rem) / ${count})`,
          transform: `translateX(calc(${index} * (100% + 0.25rem)))`,
        }}
      />
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            id={`${id}-${option.value}`}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(option.value)}
            className={cn(
              "relative z-10 h-11 truncate rounded-xl px-2 text-sm transition-colors duration-200",
              selected ? "font-semibold" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

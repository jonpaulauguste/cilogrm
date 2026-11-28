import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

import { SegmentButton } from "./segment-button";
import { SegmentThumb } from "./segment-thumb";

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
}

interface SegmentedFormProps<T extends string> {
  /** Server Action receiving `name=value` from the pressed segment. */
  action: (formData: FormData) => Promise<void>;
  name: string;
  options: readonly SegmentOption<T>[];
  current: T;
  label: string;
}

/**
 * iOS-style segmented control built from a form of submit buttons, so it works
 * before JavaScript loads. Each option is a small client component only so it
 * can show a pending state (see segment-button.tsx).
 */
export function SegmentedForm<T extends string>({
  action,
  name,
  options,
  current,
  label,
}: SegmentedFormProps<T>) {
  return (
    <form
      action={action}
      aria-label={label}
      className={cn(
        "relative grid gap-1 rounded-2xl bg-secondary p-1",
        options.length === 2 ? "grid-cols-2" : options.length === 4 ? "grid-cols-4" : "grid-cols-3",
      )}
    >
      <SegmentThumb name={name} values={options.map((o) => o.value)} current={current} />
      {options.map(({ value, label: optionLabel, icon: Icon }) => {
        const selected = value === current;
        return (
          <SegmentButton
            key={value}
            name={name}
            value={value}
            label={optionLabel}
            selected={selected}
            icon={
              Icon && <Icon className="size-5" strokeWidth={selected ? 2.25 : 1.75} aria-hidden />
            }
          />
        );
      })}
    </form>
  );
}

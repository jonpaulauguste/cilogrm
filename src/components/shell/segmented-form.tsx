import { cn } from "cn";
import type { LucideIcon } from "lucide-react";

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
 * before JavaScript loads and needs no client state (see DESIGN.md).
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
        "grid gap-1 rounded-2xl bg-secondary p-1",
        options.length === 2 ? "grid-cols-2" : "grid-cols-3",
      )}
    >
      {options.map(({ value, label: optionLabel, icon: Icon }) => {
        const selected = value === current;
        return (
          <button
            key={value}
            type="submit"
            name={name}
            value={value}
            aria-pressed={selected}
            className={cn(
              "flex flex-col items-center justify-center gap-1 rounded-xl text-sm transition-colors",
              Icon ? "h-16" : "h-11",
              selected
                ? "bg-background font-semibold shadow-[0_1px_3px_rgb(0_0_0/0.12)]"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {Icon && <Icon className="size-5" strokeWidth={selected ? 2.25 : 1.75} aria-hidden />}
            {optionLabel}
          </button>
        );
      })}
    </form>
  );
}

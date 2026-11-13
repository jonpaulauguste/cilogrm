"use client";

import { cn } from "cn";
import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

import { Spinner } from "@/components/ui/spinner";

interface SegmentButtonProps {
  name: string;
  value: string;
  label: string;
  selected: boolean;
  icon?: ReactNode;
}

/**
 * One option in a <SegmentedForm>. While its form is submitting, the option
 * that was tapped looks selected immediately (optimistic) and shows a spinner,
 * so the tap never feels ignored on a slow connection.
 */
export function SegmentButton({ name, value, label, selected, icon }: SegmentButtonProps) {
  const { pending, data } = useFormStatus();
  const submittingThis = pending && data?.get(name) === value;
  const looksSelected = pending ? submittingThis : selected;

  return (
    <button
      type="submit"
      name={name}
      value={value}
      aria-pressed={looksSelected}
      aria-busy={submittingThis || undefined}
      disabled={pending}
      className={cn(
        "flex flex-col items-center justify-center gap-1 rounded-xl text-sm transition-[background-color,color,box-shadow] duration-200",
        icon ? "h-16" : "h-11",
        looksSelected
          ? "bg-raised font-semibold shadow-[0_1px_3px_rgb(0_0_0/0.12)]"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {submittingThis ? <Spinner className="size-5" label="Saving" /> : icon}
      {label}
    </button>
  );
}

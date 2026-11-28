"use client";

import type { ComponentProps, ReactNode } from "react";
import { useFormStatus } from "react-dom";

import { cn } from "@/lib/utils";

import { Spinner } from "./spinner";

interface SubmitButtonProps extends Omit<ComponentProps<"button">, "type"> {
  /** Shown (with a spinner) while the enclosing form's action runs. */
  pendingLabel?: ReactNode;
}

/** A form's submit button that shows progress and blocks double-submits. */
export function SubmitButton({
  children,
  pendingLabel,
  className,
  disabled,
  ...props
}: SubmitButtonProps) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending || disabled}
      aria-busy={pending || undefined}
      className={cn("disabled:opacity-60", className)}
      {...props}
    >
      {pending ? (
        <span className="flex items-center justify-center gap-2">
          <Spinner />
          {pendingLabel ?? children}
        </span>
      ) : (
        children
      )}
    </button>
  );
}

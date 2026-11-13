import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  /** Optional single short line; keep screens nearly wordless. */
  hint?: string;
  action?: ReactNode;
}

/** Instagram-style empty state: outlined icon in a ring, a title, one action. */
export function EmptyState({ icon: Icon, title, hint, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 px-8 py-16 text-center">
      <span className="grid size-20 place-items-center rounded-full border-2 border-foreground">
        <Icon className="size-9" strokeWidth={1.5} aria-hidden />
      </span>
      <h2 className="text-xl font-bold tracking-tight">{title}</h2>
      {hint && <p className="max-w-64 text-sm text-balance text-muted-foreground">{hint}</p>}
      {action}
    </div>
  );
}

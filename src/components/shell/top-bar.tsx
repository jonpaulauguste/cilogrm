import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface TopBarProps {
  children: ReactNode;
  /** Optional trailing controls (icon buttons). */
  end?: ReactNode;
  className?: string;
}

/** Sticky page header. Solid background so scrolled content never bleeds through text. */
export function TopBar({ children, end, className }: TopBarProps) {
  return (
    <header
      className={cn(
        "sticky top-0 z-30 [box-sizing:content-box] flex h-14 items-center justify-between bg-background px-4 pt-[env(safe-area-inset-top)]",
        className,
      )}
    >
      {children}
      {end && <div className="flex items-center gap-1">{end}</div>}
    </header>
  );
}

export function PageTitle({ children }: { children: ReactNode }) {
  return <h1 className="text-[22px] font-bold tracking-tight">{children}</h1>;
}

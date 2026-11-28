"use client";

import { RotateCw, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";

import { EmptyState } from "@/components/shell/empty-state";
import { reportError } from "@/lib/report-error";

/**
 * Something on a signed-in screen threw (a failed query, or a form action
 * like Start or Finish). The shell stays usable around it; "Try again"
 * re-renders just this segment. Server errors arrive without their message
 * in production, so the copy stays generic and the digest goes to the logs.
 */
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    // Server errors are already reported (src/instrumentation.ts); this
    // catches ones thrown while rendering in the browser.
    reportError(error);
  }, [error]);

  return (
    <EmptyState
      icon={TriangleAlert}
      title="Something went wrong"
      hint="Your logged data is safe. Try again in a moment."
      action={
        <div className="mt-1 flex items-center gap-3">
          <button
            type="button"
            onClick={() => retry()}
            className="flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-transform active:scale-95"
          >
            <RotateCw className="size-4" aria-hidden />
            Try again
          </button>
          <Link href="/" className="rounded-full px-4 py-2.5 text-sm font-semibold">
            Home
          </Link>
        </div>
      }
    />
  );
}

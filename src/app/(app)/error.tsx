"use client";

import * as Sentry from "@sentry/nextjs";
import { RotateCw, TriangleAlert } from "lucide-react";
import { useEffect } from "react";

import { EmptyState } from "@/components/shell/empty-state";
import { Button } from "@/components/ui/button";

/** A screen failed to load. The shell (tab bar, sidebar) stays usable. */
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <EmptyState
      icon={TriangleAlert}
      title="Couldn't load this"
      action={
        <Button onClick={() => retry()} size="lg" className="mt-2 gap-2">
          <RotateCw aria-hidden />
          Try again
        </Button>
      }
    />
  );
}

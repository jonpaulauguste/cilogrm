"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

import "./globals.css";

/**
 * Last-resort screen when the root layout itself fails. It replaces the whole
 * document, so it can't read the theme cookie: it follows the OS instead.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en" style={{ colorScheme: "light dark" }}>
      <body className="grid min-h-dvh place-items-center bg-background p-8 text-center text-foreground">
        <title>cilogrm</title>
        <div className="flex flex-col items-center gap-4">
          <h1 className="text-xl font-bold tracking-tight">Something went wrong</h1>
          <button
            type="button"
            onClick={() => retry()}
            className="h-11 rounded-full bg-foreground px-6 text-sm font-semibold text-background"
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}

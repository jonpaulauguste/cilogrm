"use client";

import { useEffect } from "react";

import { brand } from "@/lib/brand";
import { reportError } from "@/lib/report-error";

/**
 * Last resort, when the root layout itself fails. It replaces the whole
 * document, so it brings its own <html> and <body> and can't rely on the
 * app's stylesheet: inline styles only, following the OS colour scheme.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    reportError(error);
  }, [error]);

  return (
    <html lang="en">
      <head>
        <title>{`Error · ${brand.name}`}</title>
        <meta name="color-scheme" content="light dark" />
      </head>
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          fontFamily: "system-ui, sans-serif",
          textAlign: "center",
          padding: "0 2rem",
        }}
      >
        <div>
          <p style={{ fontSize: 26, fontWeight: 800, letterSpacing: "-0.04em", margin: 0 }}>
            {brand.name}
          </p>
          <h1 style={{ fontSize: 20, margin: "1.5rem 0 0.5rem" }}>Something went wrong</h1>
          <p style={{ opacity: 0.6, margin: "0 0 1.5rem" }}>Your logged data is safe.</p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              font: "inherit",
              fontWeight: 600,
              padding: "0.625rem 1.25rem",
              borderRadius: 999,
              border: "none",
              background: "CanvasText",
              color: "Canvas",
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}

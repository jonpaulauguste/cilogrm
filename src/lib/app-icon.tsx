import "server-only";

import { ImageResponse } from "next/og";

import { brand } from "./brand";

/** The dumbbell mark, drawn with flexbox boxes (Satori renders this to PNG). */
function Dumbbell({ width }: { width: number }) {
  const plateW = width * 0.16;
  const plateH = width * 0.62;
  const plate = {
    width: plateW,
    height: plateH,
    borderRadius: plateW * 0.35,
    background: brand.accentColor,
  };

  return (
    <div style={{ display: "flex", alignItems: "center" }}>
      <div style={{ ...plate, height: plateH * 0.7, marginRight: width * 0.04 }} />
      <div style={plate} />
      {/* Handle: no gap, so it reads as one solid dumbbell. */}
      <div style={{ width: width * 0.4, height: width * 0.12, background: brand.accentColor }} />
      <div style={plate} />
      <div style={{ ...plate, height: plateH * 0.7, marginLeft: width * 0.04 }} />
    </div>
  );
}

interface AppIconOptions {
  size: number;
  /**
   * Maskable icons get cropped to a circle/squircle by Android, so the glyph
   * must stay inside the central 80% "safe zone".
   */
  maskable?: boolean;
}

/** Renders the dumbbell app icon as a PNG at any size. */
export function renderAppIcon({ size, maskable = false }: AppIconOptions): ImageResponse {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: brand.backgroundColor,
        borderRadius: maskable ? 0 : size * 0.22,
      }}
    >
      <Dumbbell width={size * (maskable ? 0.5 : 0.64)} />
    </div>,
    { width: size, height: size },
  );
}

/**
 * iOS launch screen: the mark centred on the brand background, like a native
 * app's storyboard. Sized in device pixels.
 */
export function renderSplash({ width, height }: { width: number; height: number }): ImageResponse {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: brand.backgroundColor,
      }}
    >
      <Dumbbell width={Math.min(width, height) * 0.26} />
    </div>,
    { width, height },
  );
}

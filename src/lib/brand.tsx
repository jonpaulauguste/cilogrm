import { ImageResponse } from "next/og";

/** Single source of truth for app identity, shared by metadata, manifest and icons. */
export const brand = {
  /** A play on "kilogram". Always lowercase, like a unit. */
  name: "cilogrm",
  shortName: "cilogrm",
  description: "Lift, eat, log. With friends.",
  /** Match the `--background` tokens so browser chrome blends in. */
  lightBackground: "#ffffff",
  darkBackground: "#000000",
  /** The icon is a white glyph on black in both themes. */
  backgroundColor: "#000000",
  accentColor: "#ffffff",
} as const;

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
  const glyph = size * (maskable ? 0.5 : 0.64);
  const plateW = glyph * 0.16;
  const plateH = glyph * 0.62;
  const barH = glyph * 0.12;

  const plate = {
    width: plateW,
    height: plateH,
    borderRadius: plateW * 0.35,
    background: brand.accentColor,
  };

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
      <div style={{ display: "flex", alignItems: "center" }}>
        <div style={{ ...plate, height: plateH * 0.7, marginRight: glyph * 0.04 }} />
        <div style={plate} />
        {/* Handle: no gap, so it reads as one solid dumbbell. */}
        <div style={{ width: glyph * 0.4, height: barH, background: brand.accentColor }} />
        <div style={plate} />
        <div style={{ ...plate, height: plateH * 0.7, marginLeft: glyph * 0.04 }} />
      </div>
    </div>,
    { width: size, height: size },
  );
}

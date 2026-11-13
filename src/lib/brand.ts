/**
 * Single source of truth for app identity. Plain data only, so it is safe to
 * import from client components (the icon renderer lives in app-icon.tsx).
 */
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

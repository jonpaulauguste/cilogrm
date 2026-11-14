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
  lightBackground: "#fafafa",
  darkBackground: "#111111",
  /** The icon is a white glyph on black in both themes. */
  backgroundColor: "#111111",
  accentColor: "#f3f3f3",
  /**
   * Where privacy questions go, shown on /privacy. Leave empty to tell
   * members to ask whoever invited them.
   */
  privacyContact: "",
} as const;

import { z } from "zod";

/**
 * Appearance preference. "system" follows the OS; the others are forced by a
 * class on <html> that the server renders from this cookie.
 */
export const themeSchema = z.enum(["system", "light", "dark"]);
export type Theme = z.infer<typeof themeSchema>;

export const THEME_COOKIE = "theme";
export const THEME_COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // one year

/** Anything unexpected (missing, tampered) safely falls back to "system". */
export function parseTheme(value: string | undefined): Theme {
  const result = themeSchema.safeParse(value);
  return result.success ? result.data : "system";
}

/** Class for <html>: empty for "system" so the CSS media query decides. */
export function themeClass(theme: Theme): string {
  return theme === "system" ? "" : theme;
}

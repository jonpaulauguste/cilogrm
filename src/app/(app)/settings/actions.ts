"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";

import { THEME_COOKIE, THEME_COOKIE_MAX_AGE, themeSchema } from "@/lib/theme";

/**
 * Saves the appearance preference. Runs on the server, so the very next render
 * already has the right class on <html> (no flash, no client script).
 *
 * Input comes from a form, so validate it like any untrusted request.
 */
export async function setTheme(formData: FormData): Promise<void> {
  const theme = themeSchema.safeParse(formData.get("theme"));
  if (!theme.success) return;

  const cookieStore = await cookies();
  cookieStore.set(THEME_COOKIE, theme.data, {
    path: "/",
    maxAge: THEME_COOKIE_MAX_AGE,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    httpOnly: true, // only the server needs to read it
  });

  revalidatePath("/", "layout");
}

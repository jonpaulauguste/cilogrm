import { z } from "zod";

/**
 * Form validation mirroring the database constraints in
 * supabase/migrations/20261113150000_profiles_and_invites.sql. The database is
 * the real authority; these give instant, friendly errors.
 */

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_.]{3,20}$/, "3–20 characters: letters, numbers, . or _");

export const displayNameSchema = z
  .string()
  .trim()
  .max(40, "Up to 40 characters")
  .transform((v) => v || undefined);

/** Same alphabet as public.generate_invite_code(); dashes and case are ignored. */
export const inviteCodeSchema = z
  .string()
  .transform((v) => v.toUpperCase().replace(/[^A-Z0-9]/g, ""))
  .pipe(z.string().regex(/^[2-9A-HJKMNP-Z]{12}$/, "Invite codes are 12 characters"));

export const timeZoneSchema = z
  .string()
  .max(64)
  .refine((tz) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }, "Unknown timezone");

export const welcomeSchema = z.object({
  code: inviteCodeSchema,
  username: usernameSchema,
  displayName: displayNameSchema.optional(),
  timeZone: timeZoneSchema.catch("America/New_York"),
});

export type WelcomeInput = z.input<typeof welcomeSchema>;

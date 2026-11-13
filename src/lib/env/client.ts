import { z } from "zod";

/**
 * Public environment variables — safe to ship to the browser.
 *
 * Each value must be referenced as a literal `process.env.NEXT_PUBLIC_*`
 * expression so Next.js can inline it at build time; destructuring or dynamic
 * access would silently produce `undefined` in the browser bundle.
 */
const clientEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  // The new-style publishable key (`sb_publishable_...`) or legacy anon JWT.
  // Safe to expose: Row Level Security is what actually protects data.
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
});

export type ClientEnv = z.infer<typeof clientEnvSchema>;

export function parseClientEnv(source: Record<string, string | undefined>): ClientEnv {
  const result = clientEnvSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid public environment variables:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

let cached: ClientEnv | undefined;

/** Lazily validated so builds that don't touch Supabase don't need the vars. */
export function clientEnv(): ClientEnv {
  cached ??= parseClientEnv({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
  return cached;
}

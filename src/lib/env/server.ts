import "server-only";

import { z } from "zod";

/**
 * Server-only secrets. The `server-only` import makes the build fail if any
 * client component ever imports this module, so these can't leak to the browser.
 *
 * Most are optional until the phase that needs them; tighten to required as
 * each feature lands.
 */
const serverEnvSchema = z.object({
  SUPABASE_SECRET_KEY: z.string().min(1).optional(), // bypasses RLS — admin tasks only
  USDA_API_KEY: z.string().min(1).optional(), // Phase 4: food search
  UPSTASH_REDIS_REST_URL: z.url().optional(), // rate limiting
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1).optional(),
  GEMINI_API_KEY: z.string().min(1).optional(), // Phase 7: photo macros
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  if (!cached) {
    const result = serverEnvSchema.safeParse(process.env);
    if (!result.success) {
      throw new Error(`Invalid server environment variables:\n${z.prettifyError(result.error)}`);
    }
    cached = result.data;
  }
  return cached;
}

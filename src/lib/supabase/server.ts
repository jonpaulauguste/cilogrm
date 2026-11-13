import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { clientEnv } from "@/lib/env/client";
import type { Database } from "@/types/database";

/**
 * Supabase client for Server Components, Server Actions and Route Handlers.
 *
 * Create a new one per request — never share a client across requests, or one
 * user's session could bleed into another's.
 *
 * Security: to identify the user, call `supabase.auth.getClaims()` (verifies
 * the JWT signature) or `getUser()` (asks the Auth server). Never trust
 * `getSession()` on the server; it reads unverified cookie data.
 */
export async function createClient() {
  const cookieStore = await cookies();
  const env = clientEnv();

  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Server Components can't set cookies. That's fine as long as the
            // proxy refreshes the session on every request (src/lib/supabase/proxy.ts).
          }
        },
      },
    },
  );
}

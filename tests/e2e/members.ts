import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

/**
 * Test members for the local stack. Sign-in goes through an admin-generated
 * magic link, which works with only Google enabled, and @supabase/ssr writes
 * the session cookies exactly as the app expects (name, encoding, chunking).
 */

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;

if (!publishable || !secret) {
  throw new Error(
    "E2E needs NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY (local stack).",
  );
}
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(url)) {
  throw new Error(`Refusing to run E2E setup against ${url}: local stack only.`);
}

export const admin = createClient(url, secret, { auth: { persistSession: false } });

export const MEMBERS = {
  alice: { email: "e2e-alice@example.test", username: "e2e_alice" },
  bob: { email: "e2e-bob@example.test", username: "e2e_bob" },
} as const;
export type MemberName = keyof typeof MEMBERS;

/** Delete and recreate a member with an empty history. */
export async function resetMember(name: MemberName): Promise<string> {
  const { email, username } = MEMBERS[name];
  const { data: list } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const existing = list.users.find((u) => u.email === email);
  if (existing) {
    // Workouts first: a cascade can reach custom exercises before their sets.
    await admin.from("workouts").delete().eq("user_id", existing.id);
    const { error } = await admin.auth.admin.deleteUser(existing.id);
    if (error) throw error;
  }
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
  const { error: profileError } = await admin
    .from("profiles")
    .insert({ id: data.user.id, username, timezone: "UTC" });
  if (profileError) throw profileError;
  return data.user.id;
}

/** Session cookies for a member, as a browser would hold them after sign-in. */
export async function sessionCookies(name: MemberName, baseURL: string) {
  const { data: link, error } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email: MEMBERS[name].email,
  });
  if (error) throw error;

  const jar = new Map<string, string>();
  const client = createServerClient(url, publishable!, {
    cookies: {
      getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
      setAll: (cookies) => cookies.forEach((c) => jar.set(c.name, c.value)),
    },
  });
  const { error: verifyError } = await client.auth.verifyOtp({
    type: "magiclink",
    token_hash: link.properties.hashed_token,
  });
  if (verifyError) throw verifyError;

  const { hostname } = new URL(baseURL);
  return [...jar].map(([n, value]) => ({
    name: n,
    value,
    domain: hostname,
    path: "/",
    httpOnly: false,
    secure: false,
    sameSite: "Lax" as const,
  }));
}

import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { INVITE_COOKIE } from "@/features/auth/constants";
import { getProfile, getUserId } from "@/lib/auth/dal";

import { WelcomeForm } from "./welcome-form";

export const metadata: Metadata = { title: "Welcome" };

/** Signed in with Google, not yet a member: redeem an invite and pick a username. */
export default async function WelcomePage() {
  if (!(await getUserId())) redirect("/login?next=/welcome");
  if (await getProfile()) redirect("/");

  // Stored normalised ("ABCDEFGHJKMN"); show it the way it was shared.
  const stored = (await cookies()).get(INVITE_COOKIE)?.value;
  const initialCode = stored?.match(/.{1,4}/g)?.join("-");

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 pt-[max(env(safe-area-inset-top),2rem)] pb-[max(env(safe-area-inset-bottom),2rem)]">
      <h1 className="text-3xl font-bold tracking-tight">Welcome</h1>
      <p className="mt-1 text-muted-foreground">Enter your invite and pick a username.</p>
      <WelcomeForm initialCode={initialCode} />
      <form action="/auth/signout" method="post" className="mt-6 text-center">
        <button
          type="submit"
          className="text-sm text-muted-foreground underline underline-offset-4"
        >
          Use a different account
        </button>
      </form>
    </main>
  );
}

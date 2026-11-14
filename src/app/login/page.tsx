import type { Metadata } from "next";
import Link from "next/link";

import { GoogleIcon } from "@/components/icons/google-icon";
import { safeNextPath } from "@/lib/auth/redirect";
import { brand } from "@/lib/brand";

export const metadata: Metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  oauth: "Sign-in failed. Try again.",
  cancelled: "Sign-in was cancelled.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNextPath(typeof params.next === "string" ? params.next : null);
  const error = typeof params.error === "string" ? ERRORS[params.error] : undefined;
  const deleted = params.deleted === "1";

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 pt-[env(safe-area-inset-top)] pb-[max(env(safe-area-inset-bottom),2rem)]">
      <h1 className="text-5xl font-extrabold tracking-[-0.04em]">{brand.name}</h1>
      <p className="mt-2 text-muted-foreground">{brand.description}</p>

      {/* A link, not a form: see src/app/auth/login/route.ts (CSP form-action). */}
      <a
        href={`/auth/login?next=${encodeURIComponent(next)}`}
        className="mt-10 flex h-12 items-center justify-center gap-3 rounded-full bg-primary text-[15px] font-semibold text-primary-foreground transition-transform active:scale-[0.98]"
      >
        <span className="grid size-6 place-items-center rounded-full bg-white">
          <GoogleIcon className="size-4" />
        </span>
        Continue with Google
      </a>

      {error && (
        <p role="alert" className="mt-4 text-center text-sm text-destructive">
          {error}
        </p>
      )}

      {deleted && (
        <p role="status" className="mt-4 text-center text-sm text-muted-foreground">
          Your account and data have been deleted.
        </p>
      )}

      <p className="mt-6 text-center text-xs text-muted-foreground">
        Invite only. ·{" "}
        <Link href="/privacy" className="underline underline-offset-2">
          Privacy
        </Link>
      </p>
    </main>
  );
}

import { SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState } from "@/components/shell/empty-state";

export const metadata: Metadata = { title: "Not found" };

/** Unknown URLs, and anything a page reports with notFound(). */
export default function NotFound() {
  return (
    <main className="flex flex-1 items-center justify-center">
      <EmptyState
        icon={SearchX}
        title="Not found"
        hint="That page doesn't exist, or it isn't shared with you."
        action={
          <Link
            href="/"
            className="mt-1 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-transform active:scale-95"
          >
            Home
          </Link>
        }
      />
    </main>
  );
}

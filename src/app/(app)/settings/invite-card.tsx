"use client";

import { Check, Copy, Share } from "lucide-react";
import { useActionState, useState } from "react";

import { Spinner } from "@/components/ui/spinner";

import { createInvite, type InviteState } from "./actions";

/** Create a single-use invite link and share or copy it. */
export function InviteCard() {
  const [state, action, pending] = useActionState<InviteState>(createInvite, { status: "idle" });
  const [copied, setCopied] = useState(false);

  if (state.status === "created") {
    const link = `${window.location.origin}/invite/${state.code}`;
    const canShare = typeof navigator.share === "function";

    return (
      <div className="space-y-3 rounded-2xl bg-secondary p-4">
        <p className="font-mono text-lg font-semibold tracking-wider">{state.code}</p>
        <p className="text-xs text-muted-foreground">Single use · expires in 14 days</p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(link);
              setCopied(true);
            }}
            className="flex h-11 items-center justify-center gap-2 rounded-full bg-background text-sm font-semibold"
          >
            {copied ? (
              <Check className="size-4" aria-hidden />
            ) : (
              <Copy className="size-4" aria-hidden />
            )}
            {copied ? "Copied" : "Copy link"}
          </button>
          {canShare && (
            <button
              type="button"
              onClick={() =>
                navigator.share({ title: "Join me on cilogrm", url: link }).catch(() => {})
              }
              className="flex h-11 items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground"
            >
              <Share className="size-4" aria-hidden />
              Share
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-2">
      <button
        type="submit"
        disabled={pending}
        className="h-11 w-full rounded-full bg-primary text-sm font-semibold text-primary-foreground transition-[transform,opacity] active:scale-[0.98] disabled:opacity-60"
      >
        {pending ? (
          <span className="flex items-center justify-center gap-2">
            <Spinner label="Creating invite" />
            Creating…
          </span>
        ) : (
          "Create invite link"
        )}
      </button>
      {state.status === "error" && (
        <p role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      )}
    </form>
  );
}

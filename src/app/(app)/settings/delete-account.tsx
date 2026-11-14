"use client";

import { useActionState, useState } from "react";

import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { SubmitButton } from "@/components/ui/submit-button";

import { deleteAccount, type DeleteAccountState } from "./actions";

/** The one irreversible action in the app: explained, then confirmed by typing. */
export function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState<DeleteAccountState, FormData>(deleteAccount, {});

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
          setOpen(true);
        }}
        className="w-full px-4 py-3.5 text-left font-semibold text-destructive transition-colors hover:bg-secondary/60"
      >
        Delete account
      </button>

      <Drawer open={open} onOpenChange={setOpen} repositionInputs={false}>
        <DrawerContent className="sm:mx-auto sm:max-w-lg">
          <form
            action={action}
            className="flex flex-col gap-3 px-4 pt-4 pb-[max(env(safe-area-inset-bottom),1rem)]"
          >
            <DrawerTitle className="text-lg font-bold tracking-tight">
              Delete your account?
            </DrawerTitle>
            <DrawerDescription className="text-[15px] text-foreground">
              This permanently deletes your profile, workouts, routines, food log, photos, comments
              and likes, and removes you from your friends&apos; lists. It can&apos;t be undone.
            </DrawerDescription>
            <label htmlFor="confirm-delete" className="text-sm text-muted-foreground">
              Type <span className="font-semibold text-foreground">delete</span> to confirm
            </label>
            <input
              id="confirm-delete"
              name="confirm"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              required
              className="h-11 rounded-xl bg-secondary px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            {state.message && (
              <p role="alert" className="text-sm text-destructive">
                {state.message}
              </p>
            )}
            <SubmitButton
              pendingLabel="Deleting…"
              className="mt-2 h-12 rounded-full bg-destructive text-[15px] font-semibold text-white"
            >
              Delete everything
            </SubmitButton>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="h-12 rounded-full bg-secondary text-[15px] font-semibold"
            >
              Cancel
            </button>
          </form>
        </DrawerContent>
      </Drawer>
    </>
  );
}

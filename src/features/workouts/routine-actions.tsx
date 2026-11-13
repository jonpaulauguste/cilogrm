"use client";

import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";

import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { Spinner } from "@/components/ui/spinner";

import { deleteRoutine } from "./actions";

/**
 * "⋯" on a routine card → bottom action sheet: Edit, Delete. Delete asks for a
 * second, explicit tap in the same sheet; logged workouts are kept.
 */
export function RoutineActions({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, startDelete] = useTransition();

  const onOpenChange = (next: boolean) => {
    if (next && document.activeElement instanceof HTMLElement) document.activeElement.blur();
    if (!next) setConfirming(false);
    setOpen(next);
  };

  const item =
    "flex h-14 w-full items-center gap-3 rounded-2xl px-4 text-left text-base font-semibold transition-colors hover:bg-secondary";

  return (
    <>
      <button
        type="button"
        aria-label={`Options for ${name}`}
        onClick={() => onOpenChange(true)}
        className="-mt-1 -mr-1 grid size-9 shrink-0 place-items-center rounded-full hover:bg-secondary"
      >
        <MoreHorizontal className="size-5" aria-hidden />
      </button>

      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="pb-[max(env(safe-area-inset-bottom),1rem)] sm:mx-auto sm:max-w-lg">
          <DrawerTitle className="px-6 pt-4 text-center">{name}</DrawerTitle>
          <DrawerDescription className="sr-only">Routine options</DrawerDescription>
          <div className="space-y-1 p-3">
            {confirming ? (
              <>
                <p className="px-4 pb-2 text-center text-sm text-muted-foreground">
                  Delete this routine? Your logged workouts stay in your history.
                </p>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => startDelete(() => deleteRoutine(id))}
                  className={`${item} justify-center text-destructive`}
                >
                  {deleting ? <Spinner /> : <Trash2 className="size-5" aria-hidden />}
                  {deleting ? "Deleting…" : "Delete routine"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  className={`${item} justify-center`}
                >
                  Cancel
                </button>
              </>
            ) : (
              <>
                <Link href={`/routines/${id}`} onClick={() => setOpen(false)} className={item}>
                  <Pencil className="size-5" aria-hidden />
                  Edit
                </Link>
                <button
                  type="button"
                  onClick={() => setConfirming(true)}
                  className={`${item} text-destructive`}
                >
                  <Trash2 className="size-5" aria-hidden />
                  Delete
                </button>
              </>
            )}
          </div>
        </DrawerContent>
      </Drawer>
    </>
  );
}

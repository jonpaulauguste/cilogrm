"use client";

import { MessageCircle, SendHorizontal, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";

import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { Spinner } from "@/components/ui/spinner";
import { addComment, deleteComment, loadComments } from "@/features/social/actions";
import type { Comment } from "@/features/social/queries";
import { relativeTime } from "@/lib/relative-time";

import { Avatar } from "./avatar";

/**
 * Speech-bubble button with the comment count; opens a sheet with the thread
 * and a box to reply. Comments load when the sheet opens, not with the feed,
 * so a long feed stays one query.
 */
export function CommentsButton({ workoutId, count }: { workoutId: string; count: number }) {
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [total, setTotal] = useState(count);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const apply = (result: Awaited<ReturnType<typeof loadComments>>) => {
    if (!result.ok) return setError(result.message);
    setError(null);
    setComments(result.comments);
    setTotal(result.comments.length);
  };

  const show = () => {
    // The drawer hides the page from assistive tech; release focus first.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    setOpen(true);
    startTransition(async () => apply(await loadComments(workoutId)));
  };

  const send = () => {
    const body = draft.trim();
    if (!body || pending) return;
    startTransition(async () => {
      const result = await addComment(workoutId, body);
      apply(result);
      if (result.ok) setDraft("");
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={show}
        aria-label={total === 1 ? "1 comment" : `${total} comments`}
        className="flex h-10 items-center gap-1.5 rounded-full px-2 text-sm font-semibold"
      >
        <MessageCircle className="size-6" strokeWidth={1.75} aria-hidden />
        <span className="tabular-nums">{total > 0 ? total : ""}</span>
      </button>

      {/* repositionInputs: see the routine editor (iOS keyboard vs tall sheets). */}
      <Drawer open={open} onOpenChange={setOpen} repositionInputs={false}>
        <DrawerContent className="h-[75dvh] sm:mx-auto sm:max-w-lg">
          <DrawerTitle className="px-4 pt-3 text-center text-base font-semibold">
            Comments
          </DrawerTitle>
          <DrawerDescription className="sr-only">Comments on this workout</DrawerDescription>

          <ul className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
            {comments === null && !error && (
              <li className="grid place-items-center py-8 text-muted-foreground">
                <Spinner className="size-5" label="Loading comments" />
              </li>
            )}
            {comments?.length === 0 && (
              <li className="py-8 text-center text-sm text-muted-foreground">No comments yet.</li>
            )}
            {comments?.map((comment) => (
              <li key={comment.id} className="flex items-start gap-3">
                <Link href={`/u/${comment.username}`} className="shrink-0">
                  <Avatar name={comment.username} path={comment.avatar_path} />
                </Link>
                <p className="min-w-0 flex-1 text-sm break-words whitespace-pre-wrap">
                  <Link href={`/u/${comment.username}`} className="font-semibold">
                    {comment.username}
                  </Link>{" "}
                  {comment.body}{" "}
                  <time dateTime={comment.created_at} className="text-muted-foreground">
                    {relativeTime(comment.created_at)}
                  </time>
                </p>
                {comment.can_delete && (
                  <button
                    type="button"
                    aria-label={`Delete comment by ${comment.username}`}
                    disabled={pending}
                    onClick={() =>
                      startTransition(async () => apply(await deleteComment(workoutId, comment.id)))
                    }
                    className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-60"
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                )}
              </li>
            ))}
          </ul>

          {error && (
            <p role="alert" className="px-4 pb-2 text-sm text-destructive">
              {error}
            </p>
          )}

          <form
            className="flex items-center gap-2 border-t px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Add a comment"
              aria-label="Add a comment"
              maxLength={500}
              autoComplete="off"
              enterKeyHint="send"
              className="h-11 min-w-0 flex-1 rounded-full bg-secondary px-4 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
            />
            <button
              type="submit"
              aria-label="Post comment"
              disabled={!draft.trim() || pending}
              className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-transform active:scale-95 disabled:opacity-40"
            >
              {pending ? <Spinner /> : <SendHorizontal className="size-5" aria-hidden />}
            </button>
          </form>
        </DrawerContent>
      </Drawer>
    </>
  );
}

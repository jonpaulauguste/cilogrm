"use client";

import { useEffect, useRef, useState, useTransition } from "react";

import { Spinner } from "@/components/ui/spinner";
import { loadMorePosts } from "@/features/social/actions";
import type { FeedPage } from "@/features/social/queries";
import type { WeightUnit } from "@/lib/units";

import { WorkoutPost } from "./workout-post";

/**
 * Posts with infinite scroll. The server renders the first page; older pages
 * load as the end of the list nears the viewport (with a button as the
 * fallback, and for keyboard and screen-reader users).
 *
 * When the server sends a new first page (a refresh or revalidation), the
 * list starts over from it rather than mixing fresh and stale pages.
 */
export function FeedList({
  page,
  authorId,
  unit,
  viewerId,
  label,
  className = "mt-4",
}: {
  page: FeedPage;
  /** Only this member's posts (a profile), or everyone you follow (Home). */
  authorId: string | null;
  unit: WeightUnit;
  viewerId: string;
  label: string;
  className?: string;
}) {
  const [first, setFirst] = useState(page);
  const [posts, setPosts] = useState(page.posts);
  const [next, setNext] = useState(page.next);
  const [error, setError] = useState<string | null>(null);
  const [pending, startLoading] = useTransition();
  const sentinel = useRef<HTMLDivElement>(null);

  // A new server page replaces whatever was loaded on top of the old one.
  if (page !== first) {
    setFirst(page);
    setPosts(page.posts);
    setNext(page.next);
    setError(null);
  }

  const loadMore = () => {
    if (!next || pending) return;
    startLoading(async () => {
      const result = await loadMorePosts(authorId, next);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setError(null);
      // Guard against a double load appending the same page twice.
      setPosts((prev) => {
        const seen = new Set(prev.map((p) => p.workout_id));
        return [...prev, ...result.data.posts.filter((p) => !seen.has(p.workout_id))];
      });
      setNext(result.data.next);
    });
  };

  const loadMoreRef = useRef(loadMore);
  useEffect(() => {
    loadMoreRef.current = loadMore;
  });

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !next || error) return;
    const observer = new IntersectionObserver(
      (entries) => entries.some((e) => e.isIntersecting) && loadMoreRef.current(),
      { rootMargin: "800px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [next, error]);

  return (
    <section aria-label={label} aria-busy={pending} className={className}>
      {posts.map((post) => (
        <WorkoutPost key={post.workout_id} post={post} unit={unit} viewerId={viewerId} />
      ))}
      {next && (
        <div ref={sentinel} className="flex flex-col items-center gap-2 py-4">
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={loadMore}
            disabled={pending}
            className="flex h-10 items-center gap-2 rounded-full px-5 text-sm font-semibold text-muted-foreground hover:text-foreground"
          >
            {pending ? <Spinner label="Loading more posts" /> : error ? "Try again" : "Load more"}
          </button>
        </div>
      )}
    </section>
  );
}

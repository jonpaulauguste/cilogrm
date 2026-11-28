import { Skeleton } from "@/components/ui/skeleton";

/** Placeholder posts, shaped like WorkoutPost, while the feed loads. */
export function FeedSkeleton({ count = 2 }: { count?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading posts">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="space-y-3 px-4 pt-6">
          <div className="flex items-center gap-3">
            <Skeleton className="size-8 rounded-full" />
            <div className="space-y-1.5">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-2.5 w-16" />
            </div>
          </div>
          <Skeleton className="h-24 rounded-2xl" />
        </div>
      ))}
    </div>
  );
}

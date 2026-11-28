import { TopBar } from "@/components/shell/top-bar";
import { FeedSkeleton } from "@/components/social/feed-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { brand } from "@/lib/brand";

/**
 * Home while it loads (and the fallback for any screen without its own
 * loading.tsx). Mirrors the real layout so content arrives without a jump.
 */
export default function HomeLoading() {
  return (
    <div aria-busy="true" aria-label="Loading" className="flex flex-col">
      <TopBar className="lg:hidden">
        <span className="text-[26px] font-extrabold tracking-[-0.04em]">{brand.name}</span>
      </TopBar>
      <Skeleton className="mx-4 mb-4 hidden h-7 w-24 lg:block" />

      <div className="flex gap-4 px-4 pt-1 pb-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex w-16 flex-col items-center gap-1.5">
            <Skeleton className="size-16 rounded-full" />
            <Skeleton className="h-2.5 w-10" />
          </div>
        ))}
      </div>

      <Skeleton className="mx-4 h-[68px] rounded-2xl" />

      <FeedSkeleton />
    </div>
  );
}

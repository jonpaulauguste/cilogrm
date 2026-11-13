import { TopBar } from "@/components/shell/top-bar";
import { Skeleton } from "@/components/ui/skeleton";

export default function ProfileLoading() {
  return (
    <div aria-busy="true" aria-label="Loading profile" className="flex flex-col">
      <TopBar>
        <Skeleton className="h-6 w-28" />
      </TopBar>

      <div className="flex items-center gap-6 px-4 pt-2 pb-5">
        <Skeleton className="size-20 shrink-0 rounded-full" />
        <div className="grid flex-1 grid-cols-3 justify-items-center gap-2">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="flex flex-col items-center gap-1.5">
              <Skeleton className="h-5 w-6" />
              <Skeleton className="h-2.5 w-12" />
            </div>
          ))}
        </div>
      </div>

      <div className="border-y px-4 py-4">
        <Skeleton className="aspect-[26/8] w-full rounded-md" />
      </div>
    </div>
  );
}

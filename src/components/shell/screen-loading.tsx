import { TopBar } from "@/components/shell/top-bar";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";

/** Generic loading state for simple screens: title placeholder + spinner. */
export function ScreenLoading() {
  return (
    <div aria-busy="true" className="flex flex-col">
      <TopBar>
        <Skeleton className="h-6 w-28" />
      </TopBar>
      <div className="grid place-items-center py-16 text-muted-foreground">
        <Spinner className="size-6" />
      </div>
    </div>
  );
}

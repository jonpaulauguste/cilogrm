import { PageTitle, TopBar } from "@/components/shell/top-bar";
import { Skeleton } from "@/components/ui/skeleton";

export default function SettingsLoading() {
  return (
    <div aria-busy="true" aria-label="Loading settings" className="flex flex-col">
      <TopBar>
        <PageTitle>Settings</PageTitle>
      </TopBar>
      {["h-[72px]", "h-[52px]", "h-11", "h-[72px]"].map((height, i) => (
        <div key={i} className="space-y-2 px-4 pt-6 first:pt-2">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className={`${height} rounded-2xl`} />
        </div>
      ))}
    </div>
  );
}

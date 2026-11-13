import { BottomNav } from "@/components/shell/bottom-nav";
import { Sidebar } from "@/components/shell/sidebar";

/**
 * Shell for every signed-in screen.
 * - Mobile/tablet: one content column + floating tab bar.
 * - Desktop (lg+): labelled sidebar on the left; the column centres in the rest.
 * - Wide (xl+): pages that render an element with `data-aside` get a wider
 *   column for their right-hand panel; everything else stays focused.
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Sidebar />
      <div className="flex flex-1 flex-col lg:pl-60">
        {/* Bottom padding clears the floating tab bar + its offset + safe area. */}
        <div className="mx-auto flex w-full max-w-lg flex-1 flex-col pb-[calc(max(env(safe-area-inset-bottom),1rem)+5.5rem)] lg:pt-4 lg:pb-10 xl:has-[[data-aside]]:max-w-[56rem] xl:has-[[data-aside]]:px-8">
          {children}
        </div>
      </div>
      <BottomNav />
    </>
  );
}

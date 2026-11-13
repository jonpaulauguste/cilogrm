import { BottomNav } from "@/components/shell/bottom-nav";

/** Shell for every signed-in tab: content column + floating tab bar. */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      {/* Bottom padding clears the floating nav (4rem) + its offset + safe area.
          On desktop the nav becomes a left rail, so only normal padding is needed. */}
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col pb-[calc(max(env(safe-area-inset-bottom),1rem)+5.5rem)] lg:pb-10">
        {children}
      </div>
      <BottomNav />
    </>
  );
}

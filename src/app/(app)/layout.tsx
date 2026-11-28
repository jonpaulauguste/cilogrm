import { BottomNav } from "@/components/shell/bottom-nav";
import { PullToRefresh } from "@/components/shell/pull-to-refresh";
import { RefreshOnReturn } from "@/components/shell/refresh-on-return";
import { Sidebar } from "@/components/shell/sidebar";
import { getUnseenActivityCount } from "@/features/social/queries";
import { requireMember } from "@/lib/auth/dal";

/**
 * Shell for every signed-in screen.
 * - Mobile/tablet: one content column + floating tab bar.
 * - Desktop (lg+): labelled sidebar on the left; the column centres in the rest.
 * - Wide (xl+): pages that render an element with `data-aside` get a wider
 *   column for their right-hand panel; everything else stays focused.
 */
export default async function AppLayout({ children }: LayoutProps<"/">) {
  // Members only: signed out → /login, not yet invited → /welcome.
  // Independent reads: run them together (the badge query never throws).
  const [profile, unseen] = await Promise.all([requireMember(), getUnseenActivityCount()]);
  const hasUnseenActivity = unseen > 0;

  return (
    <>
      <Sidebar
        username={profile.username}
        avatarPath={profile.avatar_path}
        hasUnseenActivity={hasUnseenActivity}
      />
      <div className="flex flex-1 flex-col lg:pl-60">
        {/* Bottom padding clears the floating tab bar + its offset + safe area. */}
        <div className="mx-auto flex w-full max-w-lg flex-1 flex-col pb-[calc(max(env(safe-area-inset-bottom),1rem)+5.5rem)] lg:pt-4 lg:pb-10 xl:has-[[data-aside]]:max-w-[56rem] xl:has-[[data-aside]]:px-8">
          {children}
        </div>
      </div>
      <BottomNav hasUnseenActivity={hasUnseenActivity} />
      <PullToRefresh />
      <RefreshOnReturn />
    </>
  );
}

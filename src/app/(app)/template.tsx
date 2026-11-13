/**
 * Unlike a layout, a template re-mounts on every navigation, so each screen
 * gets a short fade-and-rise as it arrives. Kept subtle (220ms, 6px) so tab
 * switching still feels instant; disabled under Reduce Motion.
 */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-1 flex-col motion-safe:animate-page-in">{children}</div>;
}

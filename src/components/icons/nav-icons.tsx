import type { SVGProps } from "react";

/**
 * Tab-bar icons, authored as outline/filled pairs so the active tab can be
 * shown by form (filled) instead of colour — the app is strictly black & white.
 */
interface NavIconProps extends SVGProps<SVGSVGElement> {
  active?: boolean;
}

function Base({ active, children, ...props }: NavIconProps & { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={active ? 2.25 : 1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      {children}
    </svg>
  );
}

export function HomeIcon({ active, ...props }: NavIconProps) {
  return (
    <Base active={active} {...props}>
      <path
        d="M3.5 10.2 12 3.5l8.5 6.7V20a.5.5 0 0 1-.5.5h-5v-6.25h-6v6.25H4a.5.5 0 0 1-.5-.5z"
        fill={active ? "currentColor" : "none"}
      />
    </Base>
  );
}

export function SearchIcon({ active, ...props }: NavIconProps) {
  return (
    <Base active={active} {...props}>
      <circle cx="10.75" cy="10.75" r="6.75" />
      <path d="m20.5 20.5-4.9-4.9" />
    </Base>
  );
}

export function ActivityIcon({ active, ...props }: NavIconProps) {
  return (
    <Base active={active} {...props}>
      <path
        d="M12 20.25S3.5 15.4 3.5 9.25A4.25 4.25 0 0 1 12 7.1a4.25 4.25 0 0 1 8.5 2.15c0 6.15-8.5 11-8.5 11z"
        fill={active ? "currentColor" : "none"}
      />
    </Base>
  );
}

export function ProfileIcon({ active, ...props }: NavIconProps) {
  return (
    <Base active={active} {...props}>
      <circle cx="12" cy="8" r="4.25" fill={active ? "currentColor" : "none"} />
      <path d="M4 20.5c1.4-3.7 4.4-5.75 8-5.75s6.6 2.05 8 5.75" />
    </Base>
  );
}

export function SettingsIcon({ active, ...props }: NavIconProps) {
  return (
    <Base active={active} {...props}>
      <path
        d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"
        fill={active ? "currentColor" : "none"}
      />
      {/* Punch the hub back out of a filled gear using the page background. */}
      <circle cx="12" cy="12" r="3" fill={active ? "var(--background)" : "none"} />
    </Base>
  );
}

export function PlusIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.25}
      strokeLinecap="round"
      aria-hidden
      {...props}
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

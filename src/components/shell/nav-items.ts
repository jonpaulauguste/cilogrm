import type { ComponentType } from "react";

import {
  ActivityIcon,
  HomeIcon,
  ProfileIcon,
  SearchIcon,
  SettingsIcon,
} from "@/components/icons/nav-icons";

export interface NavItem {
  href: string;
  label: string;
  icon: ComponentType<{ active?: boolean; className?: string }>;
}

/** Single source of truth for navigation (mobile tab bar + desktop sidebar). */
export const NAV = {
  home: { href: "/", label: "Home", icon: HomeIcon },
  search: { href: "/search", label: "Search", icon: SearchIcon },
  activity: { href: "/activity", label: "Activity", icon: ActivityIcon },
  profile: { href: "/profile", label: "Profile", icon: ProfileIcon },
  settings: { href: "/settings", label: "Settings", icon: SettingsIcon },
} satisfies Record<string, NavItem>;

export function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

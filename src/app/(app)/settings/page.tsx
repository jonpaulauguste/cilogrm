import { cn } from "cn";
import { ChevronLeft, Monitor, Moon, Sun } from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";

import { PageTitle, TopBar } from "@/components/shell/top-bar";
import { THEME_COOKIE, parseTheme, type Theme } from "@/lib/theme";

import { setTheme } from "./actions";

export const metadata: Metadata = { title: "Settings" };

const themes: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

export default async function SettingsPage() {
  const current = parseTheme((await cookies()).get(THEME_COOKIE)?.value);

  return (
    <>
      <TopBar className="justify-start gap-1">
        {/* Mobile reaches Settings from Profile; desktop has it in the sidebar. */}
        <Link
          href="/profile"
          aria-label="Back"
          className="-ml-2 grid size-10 place-items-center rounded-full lg:hidden"
        >
          <ChevronLeft className="size-7" strokeWidth={1.75} aria-hidden />
        </Link>
        <PageTitle>Settings</PageTitle>
      </TopBar>

      <section aria-labelledby="appearance" className="px-4 pt-2">
        <h2 id="appearance" className="mb-2 text-sm font-semibold text-muted-foreground">
          Appearance
        </h2>
        {/* A plain form + server action: works before JS loads, nothing to hydrate. */}
        <form action={setTheme} className="grid grid-cols-3 gap-1 rounded-2xl bg-secondary p-1">
          {themes.map(({ value, label, icon: Icon }) => {
            const selected = value === current;
            return (
              <button
                key={value}
                type="submit"
                name="theme"
                value={value}
                aria-pressed={selected}
                className={cn(
                  "flex h-16 flex-col items-center justify-center gap-1 rounded-xl text-sm transition-colors",
                  selected
                    ? "bg-background font-semibold shadow-[0_1px_3px_rgb(0_0_0/0.12)]"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-5" strokeWidth={selected ? 2.25 : 1.75} aria-hidden />
                {label}
              </button>
            );
          })}
        </form>
      </section>
    </>
  );
}

import { ChevronLeft, ChevronRight, Download, LogOut, Monitor, Moon, Sun } from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import type { ReactNode } from "react";

import { SegmentedForm } from "@/components/shell/segmented-form";
import { PageTitle, TopBar } from "@/components/shell/top-bar";
import { requireMember } from "@/lib/auth/dal";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";

import { setAiMealsPreference, setRestSeconds, setTheme, setUnits } from "./actions";
import { DeleteAccount } from "./delete-account";
import { InviteCard } from "./invite-card";
import { TargetsForm } from "./targets-form";

export const metadata: Metadata = { title: "Settings" };

const themes = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
] as const;

const units = [
  { value: "kg", label: "kg" },
  { value: "lb", label: "lb" },
] as const;

const rests = [
  { value: "60", label: "1:00" },
  { value: "90", label: "1:30" },
  { value: "120", label: "2:00" },
  { value: "180", label: "3:00" },
] as const;

const aiChoices = [
  { value: "on", label: "On" },
  { value: "off", label: "Off" },
] as const;

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="px-4 pt-6 first:pt-2">
      <h2 id={id} className="mb-2 text-sm font-semibold text-muted-foreground">
        {title}
      </h2>
      {children}
    </section>
  );
}

export default async function SettingsPage() {
  const profile = await requireMember();
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);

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

      <Section id="appearance" title="Appearance">
        <SegmentedForm
          action={setTheme}
          name="theme"
          label="Appearance"
          options={themes}
          current={theme}
        />
      </Section>

      <Section id="units" title="Units">
        <SegmentedForm
          action={setUnits}
          name="unit"
          label="Weight units"
          options={units}
          current={profile.unit_pref}
        />
      </Section>

      <Section id="rest" title="Rest between sets">
        <SegmentedForm
          action={setRestSeconds}
          name="rest"
          label="Rest timer"
          options={rests}
          current={String(profile.rest_seconds) as (typeof rests)[number]["value"]}
        />
      </Section>

      <Section id="nutrition" title="Daily targets">
        <Link
          href="/settings/targets"
          className="mb-3 flex items-center justify-between rounded-2xl border p-4 transition-colors hover:bg-secondary"
        >
          <span>
            <span className="block font-semibold">Calculate from your stats</span>
            <span className="block text-xs text-muted-foreground">
              Maintenance calories and cut / bulk targets
            </span>
          </span>
          <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
        </Link>
        <TargetsForm targets={profile} />
      </Section>

      <Section id="ai" title="Describe or snap a meal">
        <SegmentedForm
          action={setAiMealsPreference}
          name="ai"
          label="AI meal estimates"
          options={aiChoices}
          current={profile.ai_meals_enabled_at ? "on" : "off"}
        />
        <p className="mt-2 text-xs text-muted-foreground">
          When on, the descriptions and photos you choose to estimate are sent to Google Gemini,
          which may use them to improve its models. cilogrm never stores the photos.
        </p>
      </Section>

      <Section id="invite" title="Invite friends">
        <InviteCard />
      </Section>

      <Section id="account" title="Account">
        <div className="flex items-center justify-between rounded-2xl bg-secondary p-4">
          <div className="min-w-0">
            <p className="truncate font-semibold">{profile.username}</p>
            <p className="text-xs text-muted-foreground">{profile.timezone.replaceAll("_", " ")}</p>
          </div>
          <form action="/auth/signout" method="post">
            <button
              type="submit"
              className="flex h-10 items-center gap-2 rounded-full bg-background px-4 text-sm font-semibold"
            >
              <LogOut className="size-4" aria-hidden />
              Sign out
            </button>
          </form>
        </div>

        <ul className="mt-3 divide-y rounded-2xl border">
          <li>
            {/* A plain download link: the route sets Content-Disposition. */}
            <a
              href="/api/account/export"
              download
              className="flex items-center justify-between px-4 py-3.5 transition-colors hover:bg-secondary/60"
            >
              <span className="font-semibold">Download my data</span>
              <Download className="size-5 text-muted-foreground" aria-hidden />
            </a>
          </li>
          <li>
            <Link
              href="/privacy"
              className="flex items-center justify-between px-4 py-3.5 transition-colors hover:bg-secondary/60"
            >
              <span className="font-semibold">Privacy</span>
              <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
            </Link>
          </li>
          <li>
            <DeleteAccount />
          </li>
        </ul>
      </Section>
    </>
  );
}

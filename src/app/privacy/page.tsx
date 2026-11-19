import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { brand } from "@/lib/brand";

export const metadata: Metadata = { title: "Privacy" };

const UPDATED = "2026-11-19";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-bold tracking-tight">{title}</h2>
      <div className="mt-2 space-y-3 text-[15px] leading-relaxed">{children}</div>
    </section>
  );
}

/**
 * Plain-language privacy policy. Public, so it can be read before signing in.
 * Keep it true: update this page in the same change as anything that alters
 * what is collected or who receives it (docs/security.md).
 */
export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-lg flex-1 px-6 pt-[max(env(safe-area-inset-top),2rem)] pb-[max(env(safe-area-inset-bottom),3rem)]">
      <Link href="/" className="text-[26px] font-extrabold tracking-[-0.04em]">
        {brand.name}
      </Link>
      <h1 className="mt-6 text-[22px] font-bold tracking-tight">Privacy</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {brand.name} is a small, invite-only app run by one person for friends. It isn&apos;t a
        business: there are no ads, no analytics trackers, and nothing is sold. Last updated{" "}
        <time dateTime={UPDATED}>19 November 2026</time>.
      </p>

      <Section title="What's stored">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Your account:</strong> the email address and Google account ID you sign in with,
            and the username, display name and timezone you choose.
          </li>
          <li>
            <strong>Training:</strong> routines, workouts, and every set you log.
          </li>
          <li>
            <strong>Nutrition:</strong> your food log, custom foods and daily targets. If you use
            the calorie calculator: height, weight, birth year, sex, activity level and goal.
          </li>
          <li>
            <strong>Social:</strong> who you follow, likes, comments, and any profile picture or
            workout photos you upload.
          </li>
          <li>
            <strong>A sign-in cookie</strong> and a theme preference cookie. Nothing else is kept on
            your device.
          </li>
        </ul>
      </Section>

      <Section title="Who can see it">
        <p>
          Everything is private to you by default. Other members can find you by username and see
          your name, profile picture and follower counts.
        </p>
        <p>
          People whose follow request <em>you approve</em> see a summary of each finished workout
          (duration, volume, each exercise&apos;s best set), its photo and its comments. They never
          see your full set-by-set log, your food log, your targets or your body measurements.
        </p>
      </Section>

      <Section title="Who processes it">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Supabase</strong> hosts the database, sign-in and photo storage.
          </li>
          <li>
            <strong>Vercel</strong> hosts the app.
          </li>
          <li>
            <strong>Google</strong> handles sign-in.
          </li>
          <li>
            <strong>Sentry</strong> receives error reports when something breaks, plus timings for a
            sample of page loads: the error, the page address and your browser and device type. Not
            your name, email or account ID, and not your logs or meals. Reports are kept for 30
            days.
          </li>
          <li>
            <strong>USDA FoodData Central</strong> receives the text you type into food search, with
            nothing that identifies you.
          </li>
          <li>
            <strong>Google Gemini</strong>, only if you turn on &ldquo;Describe or snap a
            meal&rdquo;: the description or photo you submit is sent to Google to estimate calories.
            On the free tier Google may use that content to improve its models. {brand.name}{" "}
            doesn&apos;t store those photos. It&apos;s off until you switch it on, and you can
            switch it off in Settings.
          </li>
        </ul>
      </Section>

      <Section title="Photos">
        <p>
          Photos are shrunk and re-encoded on your device before upload, which removes location and
          camera metadata. They are kept in private storage and shown only to signed-in members who
          are allowed to see them.
        </p>
      </Section>

      <Section title="Your choices">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Download your data</strong> as a file from Settings.
          </li>
          <li>
            <strong>Delete your account</strong> from Settings. Your profile, logs, photos, likes
            and comments are removed immediately. An encrypted nightly backup of the database is
            kept for 30 days, so a copy can remain there until it expires.
          </li>
          <li>Remove a follower, a comment on your post, or a photo at any time.</li>
        </ul>
      </Section>

      <Section title="Questions">
        <p>
          {brand.privacyContact ? (
            <>
              Email <a href={`mailto:${brand.privacyContact}`}>{brand.privacyContact}</a>.
            </>
          ) : (
            <>Ask the person who invited you; they can reach the person who runs {brand.name}.</>
          )}
        </p>
        <p className="text-sm text-muted-foreground">
          This is a personal project, and this page describes how it works rather than offering
          legal advice.
        </p>
      </Section>
    </main>
  );
}

# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(Mobile-first PWA installed to the iOS/Android home screen; also used in desktop browsers.)

## Users

The builder and a small circle of friends who train together or separately, roughly 5–50 people. They use it in two equal moments:

- **In the gym, between sets:** one hand, often tired, with 60–90 seconds of rest. Logging a set has to be nearly instant.
- **Sitting down afterwards:** logging or reviewing a whole session, meals and progress.

## Product Purpose

One place to track training (exercises, sets, reps, weight), consistency (a yearly heatmap of training days) and nutrition (calories and macros), with opt-in sharing between friends. Success means people actually log every session and meal because it takes less effort than not logging.

## Positioning

A private, invite-only tracker for a friend group that combines lifting, consistency and macros in one app, with a social feed limited to people you know. It's free, with no ads and no strangers.

## Operating Context

- Gym floor: poor signal is common, so logging must survive offline.
- Kitchen or table: barcode scanning and food search.
- Feed browsing: checking friends' sessions and PRs.

## Capabilities and Constraints

- Five primary destinations:
  - **Home:** social feed with friends' finished workouts, PRs and milestones, friends' opted-in food logs, plus your own summary for today
  - **Search:** people, exercises and foods
  - **Log:** start a workout or log food
  - **Activity:** notifications
  - **Profile:** your logs, progress and heatmap
- Data is private by default. Sharing is per-category and opt-in. Friends see summaries, not raw logs.
- Invite-only sign-in through **Google only** (decided 2026-11-13). Magic links wait until the project has a verified email domain. No passwords.
- Logging is routine-based: each user sets up their split (e.g. Push, Pull, Legs) with their usual exercises. Log → Workout lists the routines and **the user always picks** (no auto-rotation). A session is prefilled from the routine and last session's weights and reps, and stays **flexible**: skip, reorder, swap or add exercises, with an option to save changes back to the routine.
- A Settings page holds preferences, starting with Appearance (System, Light, Dark).
- Food: barcode (Open Food Facts) and search (USDA) first. AI photo estimation comes later.
- $0 operating cost (free tiers only). Stack: Next.js 16, Supabase, Vercel.
- Weights are stored in kg; each user picks kg or lb for display.

## Brand Commitments

- **Name:** cilogrm, a play on "kilogram". Shown lowercase, like a unit label (the user hasn't explicitly confirmed the casing).
- **Binding visual constraints from the user:**
  - Strictly black and white
  - No gradients
  - Minimal words on screen
  - Clean, modern patterns from today's big apps, including a floating translucent bottom tab bar that compacts on scroll (as in Instagram and YouTube)

- **Standing preference (2026-11-13):** the user chose the category standard on purpose, after two rounds of more distinctive directions. Execute familiar feed-app conventions at full craft, with Instagram and YouTube as the quality bar. Avoid novelty worlds.

## Evidence on Hand

No real users, testimonials, metrics or content exist yet. The feed and stats must use empty states, never fabricated activity.

## Product Principles

1. **Logging beats everything.** The fastest path in the app is recording a set or a meal.
2. **Show, don't label.** Prefer icons, numbers and visual state over words.
3. **Private first.** Nothing is shared without an explicit opt-in.
4. **Consistency is the reward.** The heatmap and streaks are the emotional payoff.
5. **Works on bad Wi-Fi.** The server is the source of truth, but the UI never blocks on the network mid-workout.

## Accessibility & Inclusion

- Icon-only navigation still needs accessible names.
- Tap targets of at least 44 px, used one-handed.
- Respect reduced motion.
- With a black-and-white palette, contrast must come from value, not hue. State can't depend on color alone.

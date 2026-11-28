# cilogrm

A play on "kilogram": a home-screen web app (PWA) for tracking workouts, training consistency and nutrition with friends. It is built to run entirely on free tiers.

> **Status:** in daily use by a small group of friends. Workouts, social feed, progress charts, nutrition and AI meal estimates are live; performance, offline logging and a public demo are in progress. See the [roadmap](#roadmap).

## Stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript (strict)
- **UI:** Tailwind CSS v4, shadcn/ui (Radix), Lucide icons
- **Backend:** Supabase (Postgres, Auth, Row Level Security, Storage)
- **Hosting:** Vercel
- **Quality:** Vitest (unit and components), pgTAP (database and RLS), Playwright (end to end), Lighthouse CI budgets, ESLint, Prettier, GitHub Actions, Dependabot
- **Monitoring:** Sentry (errors, no personal data), Vercel Speed Insights (real-user Web Vitals)

## Getting started

Prerequisites: Node 22+ (`.nvmrc` pins 24 LTS), pnpm (`corepack enable pnpm`), and Docker for the local database.

```bash
pnpm install
cp .env.example .env.local   # then fill in values printed by the next command
pnpm db:start                # local Supabase in Docker
pnpm dev                     # http://localhost:3000
```

## Scripts

| Command                     | What it does                                                |
| --------------------------- | ----------------------------------------------------------- |
| `pnpm dev`                  | Start the dev server                                        |
| `pnpm check`                | Lint, typecheck, format check and unit tests (what CI runs) |
| `pnpm test` / `test:watch`  | Unit and component tests (Vitest)                           |
| `pnpm e2e`                  | End-to-end tests (Playwright; local stack and a build)      |
| `pnpm lighthouse`           | Lighthouse budgets on signed-in screens (after `pnpm e2e`)  |
| `pnpm db:start` / `db:stop` | Start or stop the local Supabase stack                      |
| `pnpm db:reset`             | Re-apply migrations and seed data locally                   |
| `pnpm db:test`              | Run database (RLS) tests with pgTAP                         |
| `pnpm db:types`             | Regenerate TypeScript types from the database schema        |
| `pnpm bench`                | Seed 50 members × 2 years locally and time the hot queries  |

## Project layout

```text
docs/            architecture decisions (adr/) and the security model
src/app/         routes, layouts, manifest and generated icons
src/components/  shared UI (shadcn components live in ui/)
src/lib/         env validation, Supabase clients, security helpers
src/proxy.ts     per-request CSP nonce + Supabase session refresh
supabase/        local config, migrations, seed data and database tests
```

## Security

The full model is in [docs/security.md](docs/security.md). In short:

- Row Level Security on every table
- Invite-only, passwordless auth
- Nonce-based Content Security Policy ([ADR 0001](docs/adr/0001-nonce-based-csp.md))
- Strict security headers
- Server-only secrets
- Dependency scanning in CI

## Roadmap

- [x] **Phase 0:** foundation (tooling, CI, security headers, PWA shell)
- [x] **Phase 1:** Google sign-in, invite-only membership, profiles, RLS + tests
- [x] **Polish:** loading skeletons, pull-to-refresh, launch screen, nav motion, light/dark/system theme
- [x] **Phase 2:** routines (your split), prefilled workout logging, rest timer, real stats
- [ ] **Phase 2b:** offline set logging (queue + sync)
- [x] **Consistency:** heatmap and streaks (shipped with Phase 2; full-year view still to come)
- [x] **Phase 4:** nutrition: USDA search, custom foods, daily macros, TDEE targets (barcode scanning still to come)
- [x] **Phase 5:** per-exercise progress charts (best set, estimated 1RM, volume) and PR badges in the feed
- [x] **Phase 3 (social):** approve-to-follow, workout posts in the feed (summaries only), likes, activity, member search and profiles
- [x] **Phase 6:** profile pictures and post photos (private buckets, EXIF stripped), comments, unseen-activity dot
- [x] **Phase 7:** describe or snap a meal (Gemini; opt-in, daily cap, photos never stored)
- [x] **Hardening:** account deletion, data export, privacy page, request limits in Postgres
- [ ] **Phase 8:** polish, accessibility audit, backups

### Next: performance, resilience and a public demo

Each step ships as its own pull request.

- [x] **Quick wins:** streak computed in SQL (one integer instead of 400 days of rows), the feed streams in behind the page, independent reads run in parallel, narrower cache revalidation, error pages, input and limit fixes
- [x] **Database performance:** PRs and per-exercise summaries precomputed when a workout finishes (feed about 40× faster on two years of data for 50 members, [ADR 0009](docs/adr/0009-precomputed-workout-stats.md)), indexes that match the hot queries, infinite scroll for the feed and paging for Activity, `pnpm bench`
- [x] **Testing and monitoring:** Playwright end-to-end flows and Lighthouse budgets on signed-in screens in CI, privacy-preserving Sentry, Vercel Speed Insights ([ADR 0010](docs/adr/0010-observability.md)). The budgets caught a fade that hid LCP and 100 KB of JavaScript on every screen.
- [x] **Live workout session:** set ids made on the device and idempotent snapshot saves with retry ([ADR 0011](docs/adr/0011-device-owned-sessions.md)); add, remove and reorder exercises mid-workout; empty workouts; save changes back to the routine; RPE and notes; rest timer setting that survives reloads; "last time" hints and next-weight suggestions; edit or delete finished workouts (stats and PRs follow)
- [ ] **Offline logging:** service worker plus an IndexedDB outbox that syncs when the signal returns
- [ ] **Web Push:** follow requests, likes, comments and rest alerts
- [ ] **Insights:** weekly volume per muscle group, full-year heatmap, body-weight trend, live activity badge, unified search, profile editing
- [ ] **Public demo:** a read-only demo account refreshed nightly, automated backups

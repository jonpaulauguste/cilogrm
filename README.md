# cilogrm

A play on "kilogram": a home-screen web app (PWA) for tracking workouts, training consistency and nutrition with friends. It is built to run entirely on free tiers.

> **Status:** Phase 1 complete (sign-in, invites, membership). See the [roadmap](#roadmap).

## Stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript (strict)
- **UI:** Tailwind CSS v4, shadcn/ui (Radix), Lucide icons
- **Backend:** Supabase (Postgres, Auth, Row Level Security, Storage)
- **Hosting:** Vercel
- **Quality:** Vitest, Playwright, pgTAP, ESLint, Prettier, GitHub Actions, Dependabot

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
| `pnpm test` / `test:watch`  | Unit tests (Vitest)                                         |
| `pnpm db:start` / `db:stop` | Start or stop the local Supabase stack                      |
| `pnpm db:reset`             | Re-apply migrations and seed data locally                   |
| `pnpm db:test`              | Run database (RLS) tests with pgTAP                         |
| `pnpm db:types`             | Regenerate TypeScript types from the database schema        |

## Project layout

```text
docs/            architecture decisions (adr/), runbooks/ and the security model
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
- [x] **Error tracking:** Sentry, privacy-scrubbed, production only
- [x] **Backups:** nightly encrypted database dump, kept 30 days ([runbook](docs/runbooks/restore.md))
- [ ] **Phase 8:** polish, accessibility audit

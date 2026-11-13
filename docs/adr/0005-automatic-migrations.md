# ADR 0005: Apply production migrations automatically on merge

- **Status:** Accepted
- **Date:** 2026-11-14

## Context

Until now, migrations reached production by pasting SQL into the Supabase SQL Editor. In one day this caused three incidents:

1. `follow_lists` was merged and deployed but never applied, so the followers page crashed.
2. `nutrition` was pasted partially: the tables existed, but `copy_food_day()` and the final `revoke`/`grant` lines were missing.
3. Each manual paste also had to insert its own row into `supabase_migrations.schema_migrations`, or the CLI would later try to apply it again.

Manual steps that must happen "before merging" are exactly the kind that get skipped.

## Decision

- `.github/workflows/migrate.yml` runs `supabase db push` whenever files under `supabase/migrations/` change on `main` (and on manual dispatch). It prints a `--dry-run` first, so the job log shows what was applied.
- Credentials (`SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`) are secrets on a GitHub **Environment** named `production`, so only that job can read them. The project ref is a non-secret environment variable.
- Runs are serialised and never cancelled midway (`concurrency`, `cancel-in-progress: false`).
- PRs already prove every migration applies cleanly to a fresh database and passes pgTAP (`ci.yml`), so `main` only receives tested migrations, provided branch protection requires CI.

**Ordering.** Vercel deploys in parallel with this job. A push takes ~30–60 s and a build ~1–2 min, so the schema normally lands first. To make the remaining race harmless, **migrations must be backward compatible**: expand first (add tables, columns, functions), and contract (drop or rename) only in a later PR once no deployed code depends on the old shape.

## Alternatives considered

- **Supabase GitHub integration:** less YAML, but less control over when it runs and harder to see in the repo's history.
- **Disable Vercel auto-deploy; migrate, then deploy from the Action:** ordering is guaranteed, but it needs a Vercel token and a more complex pipeline. Worth it once there's real traffic or destructive migrations.

## Consequences

- No more pasting SQL; the migration history stays correct automatically.
- `SUPABASE_ACCESS_TOKEN` is a personal access token with access to **every project in the Supabase account**. Mitigations: environment-scoped secret, rotate it if leaked, and consider a dedicated Supabase organisation for production later.
- Destructive changes now need discipline (expand/contract), because they deploy without a human step.

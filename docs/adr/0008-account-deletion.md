# ADR 0008: Account deletion without the service-role key

- **Status:** Accepted
- **Date:** 2026-11-15

## Context

Members must be able to delete their account and everything they own. Deleting an auth user normally means calling the Auth admin API with the service-role (secret) key, which bypasses every RLS policy. Putting that key in the web app's environment for one button widens the blast radius of any server-side bug.

## Decision

- `public.delete_account()` is a `SECURITY DEFINER` function that deletes `auth.users` where `id = auth.uid()`. It takes no arguments, so there is no id to tamper with: it can only delete its caller.
- Every member-owned table cascades from `profiles`, which cascades from `auth.users`. One exception needed handling: `workout_sets.exercise_id` is `ON DELETE RESTRICT`, and the cascade reaches a member's custom exercises before their sets. The function deletes the member's workouts first.
- The server action (`settings/actions.ts`) takes the user from the verified session, requires the word "delete", removes the member's files from Storage (cascades don't reach Storage, and direct SQL deletes from storage tables are blocked), calls the function, then clears the local session.
- `GET /api/account/export` returns the member's rows as JSON, scoped by RLS, so people can leave with their data.

## Consequences

**Positive**

- The secret key stays out of the app entirely.
- `supabase/tests/database/10_hardening.test.sql` proves no rows remain in any table and that other members are untouched.

**Negative**

- Storage cleanup and the database delete aren't one transaction. Files go first; if the delete then fails, the account survives without its photos, which is recoverable. The reverse order could strand files nobody can remove.
- A stolen session can delete the account. That's true of any design without re-authentication; Google re-auth before deletion is the next step if this goes public.
- Deletion is immediate in the live database. Since 2026-11-19 an encrypted nightly backup is kept for 30 days (see `docs/runbooks/restore.md`), so a deleted account can survive there until the backup expires; the privacy page says so.

# ADR 0003: Friends see workout summaries through functions, never through table access

- **Status:** Accepted
- **Date:** 2026-11-13

## Context

Logged workouts now appear as posts in a feed, for you and for the people you follow. The product decisions (made with the user) were:

- **Follows need approval**, like a private Instagram account. Members are auto-connected with whoever invited them.
- **Posts show a summary:** duration, volume, set count, and each exercise with its best set. Not the full set-by-set log.
- **Likes now, comments later.**

The tempting implementation is to add an RLS policy such as "followers can select my workouts and sets". That would make "summary only" a UI convention: any follower could query `workout_sets` directly through the API and read the full raw log.

## Decision

- `workouts` and `workout_sets` keep their **owner-only** RLS.
- Friends' data is exposed only through `SECURITY DEFINER` functions that return aggregates:
  - `feed()`: posts from you and your accepted followees, with keyset pagination
  - `member_profile()`: profile header data and counts
  - `search_members()`: username and name lookup; `LIKE` wildcards are escaped
  - `activity()`: follow requests, new followers, and likes on your workouts

  Each function checks `private.is_member()` and selects only summary columns.

- `follows` is plain RLS:
  - You create requests only as `pending`, because the `status` column isn't insertable.
  - Only the followee can accept, and only into `accepted`.
  - Either side can delete.
  - `accepted_at` is stamped by a trigger.
- `workout_likes`: you can only like what `private.can_view_workout()` says you can see.

## Consequences

**Positive**

- "Summaries only" is enforced by the database.
- `supabase/tests/database/03_social.test.sql` proves an approved follower still reads zero raw sets.

**Negative**

- Showing full detail later is a function change, not a policy tweak. That's deliberate: sharing more should be a conscious decision.
- Definer functions bypass RLS, so every new one needs its own membership check and a test. The RPC allowlist test in `01_profiles_invites.test.sql` forces any new public function to be added on purpose.

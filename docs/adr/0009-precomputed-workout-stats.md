# ADR 0009: Precomputed workout stats, and cursor paging

- **Status:** Accepted
- **Date:** 2026-11-28

## Context

Every feed read answered "is this set a PR?" from scratch. For each post on the page, and each exercise in it, `feed()` scanned the author's entire history for that exercise. The cost grew with the length of everyone's history, and was paid by every visit to Home, every profile and every pull-to-refresh. `logged_exercises()` and `exercise_progress()` re-aggregated raw sets in the same way.

The feed also stopped at 20 posts: the SQL function accepted a cursor, but the app never passed one. Activity stopped at 50 events.

## Decision

**Store per-exercise workout summaries** in `workout_exercise_stats`, one row per exercise in a finished workout: sets, best set, max reps, estimated 1RM, volume and an `is_pr` flag.

- **Written by triggers** that call SECURITY DEFINER functions:
  - when a workout finishes (or is inserted already finished);
  - when a finished workout's sets are inserted, edited or deleted;
  - when finished workouts are deleted. This trigger fires once per statement, so account deletion doesn't recompute once per workout.
- **Only the database writes it.** Members can't write the table, and RLS lets them read only their own rows. Other members' summaries still reach them only through `feed()` and its follow rules (ADR 0003).
- **PR flags** are recomputed per member and exercise with one window function (`range … exclude group`). "Earlier" means strictly earlier, the same rule as before. An edit to an old workout corrects every later flag.
- **`feed()`, `exercise_progress()` and `logged_exercises()` read the summaries.** The existing pgTAP tests for PR flags, best sets, Epley estimates and volume pass unchanged against the new implementation.
- **A one-off backfill** in the migration fills the table. `private.backfill_workout_stats()` does the same for bulk loads that bypass triggers.

**Indexes that match the reads:**

- `workouts (user_id, ended_at desc, id desc) where ended_at is not null` for feed pages.
- `workout_sets (user_id, completed_at) where completed_at is not null` for the heatmap, today's sets and the streak.
- `activity_by_day()` now compares `completed_at` against the member's local midnights, so the index can serve it. The old version converted every row's timestamp first.

**Cursor paging, with ties broken:**

- **Feed:** pages by `(ended_at, id)`. A timestamp-only cursor would skip or repeat posts that finished in the same instant.
- **Activity:** pages by `(at, kind:actor:workout)`. Its events come from three tables with no shared id, and bulk-inserted rows can share a timestamp. The benchmark seed's likes did exactly that.

## Results

Measured with `pnpm bench` (`scripts/bench/`) on a laptop-class container with the local Supabase stack:

- **Data:** 50 members, two years of training. That's 18,273 workouts, 365,460 sets and 55,084 likes, and each member follows 20 others.
- **Method:** 30 timed calls after 3 warm-ups, as one member. The same seed was run on the old and new schema; figures are the second run of each.

| Query                                | Before (median / p95) | After (median / p95) |
| ------------------------------------ | --------------------- | -------------------- |
| `feed()` first page (Home)           | 154.4 / 207.1 ms      | **3.9 / 5.0 ms**     |
| `feed(author)` (a profile)           | 115.3 / 184.6 ms      | **2.3 / 3.3 ms**     |
| `logged_exercises()` (Progress)      | 16.6 / 17.5 ms        | **2.9 / 3.6 ms**     |
| `exercise_progress()` (one exercise) | 3.8 / 9.7 ms          | **1.5 / 1.8 ms**     |
| `activity_by_day()`, 189 days        | 2.0 / 2.8 ms          | 1.8 / 1.9 ms         |
| `current_streak()`                   | 2.3 / 3.5 ms          | 2.1 / 2.2 ms         |

The feed is about 40× faster and no longer depends on how much history the authors have. The activity and streak queries were already cheap at this size. At about 7,000 sets per member, most of the 2 ms is per-call overhead; the query itself now runs as a 0.2 ms index-only scan. Their gain is that they stay flat as history grows. Absolute numbers vary between runs and machines; the ratios hold.

About 4% of exercise entries are flagged as PRs (3,688 of 91,365), which is a plausible rate for slow, steady progress.

## Consequences

**Positive**

- Feed and Progress cost no longer grows with history.
- One place defines a "best set", the 1RM estimate and PRs. The feed and Progress can't disagree.
- Members can scroll their whole history.

**Negative**

- **Writes do more work.** Finishing a workout, or editing a finished one, recomputes that member's PR flags for the exercises involved (a window over their history of those exercises). That is milliseconds, and those writes are rare next to reads.
- **A second copy of derived data.** It is kept correct by triggers rather than application code, and pgTAP proves edits and deletes propagate. A bulk load that bypasses triggers must call `private.backfill_workout_stats()`, as the benchmark seed does.
- **Like and comment counts are still counted per post.** At 20 posts per page they cost little. If they ever show up in measurements, trigger-maintained counters are the next step.

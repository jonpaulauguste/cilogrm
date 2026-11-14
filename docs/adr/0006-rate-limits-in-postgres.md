# ADR 0006: Request limits are enforced in Postgres

- **Status:** Accepted
- **Date:** 2026-11-15

## Context

Three things needed limits: the Gemini free tier (one shared daily quota for every member), the USDA search proxy, and write-heavy social actions (comments, likes, follow requests). The original plan named Upstash Redis.

The browser talks to Supabase directly with the publishable key. A limiter that lives in the Next.js layer only covers requests that go through Next.js: anyone can skip it by calling the Supabase REST API themselves.

## Decision

One fixed-window counter table, `rate_limits (user_id, action, window_start, count)`, reachable only through `SECURITY DEFINER` functions.

- `private.take_rate_limit(user, action)` increments the counter and returns what's left, or `-1` at the limit. The limits are a small table inside `private.rate_limit_rule()`.
- Writes are limited by **triggers** on the tables themselves (`workout_comments`, `workout_likes`, `follows`), so they hold however the row arrives.
- Server-side calls to paid or shared APIs go through `public.take_rate_limit(action)` (food search) and `public.claim_ai_meal()` (which also checks the member opted in).
- Shared upstream quotas also get a **project-wide** counter, `private.global_rate_limits`, checked by `private.take_global_limit(action)`. `claim_ai_meal()` takes the member's allowance first, then the project's (`ai_meal_global`); if the project is out it raises `ai_budget_spent`, which rolls back the member's count. Added 2026-11-16 once it was clear a per-member cap can't protect one shared free-tier quota.
- Per-member **quotas** (routines, custom exercises, workouts per day, custom foods, log entries per day, stored images) are plain count checks in triggers and storage policies.

Upstash was removed from the environment schema: nothing uses it.

## Consequences

**Positive**

- Can't be bypassed from the client, and needs no extra service, account or secret.
- Limits are covered by the same pgTAP suite as the RLS policies.

**Negative**

- Each limited call costs one small write. Fine at this scale; a public launch would want an edge limiter (Vercel Firewall or Upstash) in front for unauthenticated traffic, keeping these as the backstop.
- Fixed windows allow a burst of up to twice the limit across a window boundary. Acceptable for abuse protection; it isn't billing.
- A refused write rolls back, so refused attempts aren't counted. That's intended: the counter only needs to know about successes to refuse the next one.

**Not done: invite redemption throttling.** A failed `redeem_invite()` raises, which rolls back any attempt record written in the same transaction, so it can't count its own failures without changing its contract. Codes carry ~59 bits of entropy, expire and are single-use, so guessing is impractical at any request rate Supabase's gateway allows. Revisit if codes ever get shorter.

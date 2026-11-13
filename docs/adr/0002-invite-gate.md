# ADR 0002: Invite-only access enforced at membership, not at sign-in

- **Status:** Accepted
- **Date:** 2026-11-13

## Context

cilogrm is for a closed group of friends, so new accounts need an invite. Login is Google OAuth only. We dropped magic links because Resend can only email the account owner until a domain is verified, and we have no domain ($0 constraint).

The obvious design is to reject the sign-up itself, using Supabase's "before user created" auth hook. With OAuth that doesn't work cleanly:

- The hook can't see our invite code. Google's redirect carries no custom data, and `signInWithOAuth` has no `data` option.
- The alternative would be an email allowlist, which means typing in every friend's address by hand.

## Decision

Separate **authentication** (who you are) from **membership** (whether you're in):

1. Anyone can authenticate with Google. A new auth user starts **inert**.
2. Membership means having a row in `public.profiles`.
   - There is no INSERT policy or grant on that table.
   - The only way to create a profile is the `SECURITY DEFINER` function `public.redeem_invite(code, username, …)`.
   - It locks the invite row, validates it, and creates the profile in one transaction.
3. Every member-only table's RLS policies require `public.is_member()`, alongside ownership checks.
4. Invite codes:
   - 12 characters from a 31-symbol, look-alike-free alphabet, about 59 bits of entropy
   - Stored as SHA-256 hashes, never in plaintext
   - Single use, expire after 14 days, and members can have at most 10 open at once
   - Every failure returns the same error message, so an attacker can't probe which codes exist
5. Bootstrap: the very first invite is created with `public.admin_create_invite()`, which only privileged roles (the SQL editor or the service role) can run.
6. In the app:
   - `src/proxy.ts` sends signed-out visitors to `/login`.
   - `requireMember()` in the data access layer sends signed-in non-members to `/welcome`.
   - The database's RLS is the real enforcement; the app checks only exist for a good user experience.

## Consequences

**Positive**

- Works with any OAuth provider and stays on the free tier.
- The security boundary lives in Postgres, so it holds even if an app route forgets a check.
- Invites record `invited_by`. That gives a natural first "follow" for the social features.

**Negative**

- Strangers can create _auth_ users, which take up a little space but can't access anything. If that ever matters, a scheduled cleanup can delete auth users with no profile that are older than 7 days.
- `getClaims()` verifies the token locally, so a signed-out session's access token stays valid until it expires (1 hour). That's acceptable for this data.

**Tests**
`supabase/tests/database/01_profiles_invites.test.sql` checks each rule from the point of view of the role that would try to break it: anonymous visitor, non-member, member and attacker.

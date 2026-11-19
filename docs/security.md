# Security model

A living document. Update it whenever a feature changes what data we hold or who can reach it.

## Assets we protect

- **Health data:** body weight, nutrition, training history. It's personal, and users expect it to stay private.
- **Account access:** Google identities and email addresses.
- **Secrets:** Supabase secret key, third-party API keys.

## Trust boundaries

```
Browser ──(publishable key + user JWT)──▶ Supabase (Postgres + RLS)
   │
   └──▶ Next.js server (Vercel) ──(server-only secrets)──▶ USDA / Gemini
```

The browser is untrusted. Anything it sends is validated on the server, and every database row is protected by Row Level Security, whoever sends the query.

## Controls

| Threat                                | Control                                                                                                                                                                        | Status     |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- |
| XSS                                   | Nonce-based CSP with `strict-dynamic` (ADR 0001); React escaping                                                                                                               | ✅ Phase 0 |
| Clickjacking                          | `frame-ancestors 'none'` + `X-Frame-Options: DENY`                                                                                                                             | ✅ Phase 0 |
| Protocol downgrade                    | HSTS (2 years, preload) + `upgrade-insecure-requests`                                                                                                                          | ✅ Phase 0 |
| Secret leakage to client              | `server-only` import on secret-bearing modules; only `NEXT_PUBLIC_*` vars are bundled                                                                                          | ✅ Phase 0 |
| Misconfiguration                      | Env validated with Zod at first use; fails loudly                                                                                                                              | ✅ Phase 0 |
| Vulnerable dependencies               | Dependabot + `pnpm audit` in CI                                                                                                                                                | ✅ Phase 0 |
| Reading other users' data             | RLS on every table, deny by default, explicit column grants; pgTAP tests per policy                                                                                            | ✅ Phase 1 |
| Unauthorized access                   | Membership gate: profiles only via `redeem_invite()`; hashed, expiring, single-use codes (ADR 0002)                                                                            | ✅ Phase 1 |
| Credential stuffing                   | No passwords: Google OAuth only (PKCE)                                                                                                                                         | ✅ Phase 1 |
| Session forgery                       | Server identifies users via `getClaims()` (verified JWT), never `getSession()`                                                                                                 | ✅ Phase 1 |
| Open redirect after login             | `safeNextPath()` allows same-origin paths only (unit tested)                                                                                                                   | ✅ Phase 1 |
| CSRF                                  | SameSite=Lax cookies; sign-out is POST with an Origin check; Server Actions check origin                                                                                       | ✅ Phase 1 |
| Over-sharing to friends               | Followers never get table access to workouts/sets; they see summaries via `SECURITY DEFINER` functions (ADR 0003)                                                              | ✅ Phase 3 |
| Unwanted followers                    | Follows need approval; status isn't client-insertable; only the followee can accept (pgTAP)                                                                                    | ✅ Phase 3 |
| Abuse of paid/limited APIs            | Per-member limits counted in Postgres: AI meals 20/day, food search 90/min (ADR 0006)                                                                                          | ✅         |
| Write floods                          | Rate-limit triggers on comments, likes and follow requests; quotas on routines, exercises, workouts, foods, images (ADR 0006)                                                  | ✅         |
| Images seen by the wrong people       | Private buckets; storage policies decide; served by a same-origin route as the caller (ADR 0007)                                                                               | ✅         |
| Location leakage in photos            | Photos are re-encoded on a canvas before upload, which drops EXIF/GPS; buckets accept JPEG only                                                                                | ✅         |
| Malicious uploads                     | Fixed `image/jpeg` content type and `nosniff` on serving; size limits; names must match `<owner>/<uuid>.jpg`                                                                   | ✅         |
| Data sent to an AI provider           | Opt-in per member with a disclosure, server-stamped; photos pass through and are never stored; model output is schema-validated and plausibility-checked                       | ✅         |
| Prompt injection via meal text/photos | The model has no tools and returns numbers only; output is validated, shown for review, and never executed or rendered as markup                                               | ✅         |
| Data kept after someone leaves        | `delete_account()` deletes only its caller; cascades proven by pgTAP; JSON export (ADR 0008)                                                                                   | ✅         |
| Errors that nobody sees               | Sentry (errors + 10% of traces, production builds only); no identity, cookies, headers, bodies or query strings; invite codes scrubbed from URLs (`src/lib/sentry/options.ts`) | ✅         |
| Service-role key exposure             | Not used by the app at all (ADR 0008)                                                                                                                                          | ✅         |

## Known accepted risks

- `style-src 'unsafe-inline'` (see ADR 0001).
- Free-tier Supabase has no automatic backups. Mitigated by a nightly `pg_dump`, encrypted to an `age` public key and kept as a GitHub Actions artifact for 30 days (`.github/workflows/backup.yml`, [restore runbook](runbooks/restore.md)). The privacy page states the retention. Storage files (photos) are not backed up.
- Gemini's free tier may train on submitted meal descriptions and photos. Disclosed, opt-in, off by default.
- Invite redemption isn't throttled beyond Supabase's gateway limits; codes have ~59 bits of entropy (ADR 0006).
- Images are proxied through Vercel rather than a CDN (ADR 0007).

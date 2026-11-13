# ADR 0004: Food log entries store a snapshot of the food, not a reference to a shared cache

- **Status:** Accepted
- **Date:** 2026-11-14

## Context

Phase 4 adds food logging. Foods come from three places: USDA FoodData Central search (through our server), barcodes via Open Food Facts (next PR), and members' own custom foods.

The original plan had a shared `foods` table: results from USDA/OFF would be cached there and log entries would reference them. That raises a trust problem. If members can write to a shared cache (directly, or by passing "USDA" values through a server action), one member can change the calories every other member sees for "Banana, raw". Preventing that means writing the cache only with the service-role key, which adds a high-value secret to a feature that doesn't need one.

## Decision

- `food_logs` rows store a **snapshot**: name, brand, macros per 100 g, and serving size, plus `source` and `external_id` (or `custom_food_id`) for provenance.
- Per-entry totals (`kcal`, `protein_g`, …) are **generated columns** (`quantity_g × per-100 g`), so they can never drift from the amount. Clients may update only `meal` and `quantity_g`; the snapshot is immutable.
- There is **no shared food table**. `custom_foods` is owner-only.
- "Recent foods" and "copy previous day" read from your own log (`recent_foods()`, `copy_food_day()`, both `SECURITY INVOKER`, so RLS applies).
- USDA search goes through `GET /api/foods/search`: the key stays server-side, results are validated and cleaned (`usda-parse.ts`, including an Atwater plausibility check that drops broken branded rows), and identical queries are shared through Next's fetch cache for a day.
- Food logs are **owner-only**, including for accepted followers. Sharing food with friends will be a separate, opt-in feature.

## Consequences

**Positive**

- No member can affect another member's data. No service-role key is needed.
- Editing or deleting a custom food never rewrites past days.
- Recent foods and copying a day work without calling USDA, so they keep working if USDA is down or rate-limited.
- `supabase/tests/database/05_nutrition.test.sql` proves a mutual follower reads zero food rows and can't reference someone else's custom food.

**Negative**

- Some duplicated data: the same food's macros are stored on every entry. At ~150 bytes per entry this is negligible on the free tier (see `docs/plans/hardening-plan.md`).
- A correction to a USDA value won't reach entries already logged. That's intended: history shows what you logged at the time.
- Search results are not stored, so every new query hits USDA once per day. With `USDA_API_KEY` (1,000 requests/hour) this is far above what ~30 members need. Locally, `DEMO_KEY` is used, which has tight per-IP limits.

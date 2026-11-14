-- A project-wide daily budget for AI meal estimates.
--
-- The Gemini free tier is one quota shared by every member. A per-member cap
-- alone doesn't protect it: a handful of heavy users can spend it all and
-- everyone else gets raw upstream errors. This adds a global counter, checked
-- in the same transaction as the member's own allowance, so we refuse
-- cleanly before Google does. See docs/adr/0006-rate-limits-in-postgres.md.
--
-- Backward compatible (expand only): a new table and function, and replaced
-- function bodies with unchanged signatures. The previous app version keeps
-- working; it shows its generic error when the budget is spent.

-- ---------------------------------------------------------------------------
-- Limits
-- ---------------------------------------------------------------------------
create or replace function private.rate_limit_rule(p_action text, out max_count integer, out window_seconds integer)
language sql
immutable
set search_path = ''
as $$
  select r.max_count, r.window_seconds
  from (values
    ('ai_meal',          8, 86400), -- per member; leaves room for others on the shared quota
    ('ai_meal_global', 200, 86400), -- whole project; keep below the Gemini free-tier RPD in AI Studio
    ('food_search',     90, 60),    -- USDA proxy: debounced typing, not scraping
    ('comment',         30, 600),
    ('follow',          60, 3600),
    ('like',           300, 3600)
  ) as r (action, max_count, window_seconds)
  where r.action = p_action;
$$;

-- ---------------------------------------------------------------------------
-- Project-wide counters
-- ---------------------------------------------------------------------------
-- In the private schema, which the Data API doesn't expose, so there's no
-- table for RLS to guard in the first place.
create table private.global_rate_limits (
  action text not null,
  window_start timestamptz not null,
  count integer not null default 1,
  primary key (action, window_start)
);
revoke all on private.global_rate_limits from public, anon, authenticated;

-- Same contract as private.take_rate_limit, without a member: returns how many
-- are left in the window, or -1 at the limit (nothing counted).
create function private.take_global_limit(p_action text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_max integer;
  v_seconds integer;
  v_window timestamptz;
  v_count integer;
begin
  select max_count, window_seconds into v_max, v_seconds from private.rate_limit_rule(p_action);
  if v_max is null then
    raise exception 'unknown rate limit: %', p_action using errcode = '22023';
  end if;

  v_window := to_timestamp(floor(extract(epoch from now()) / v_seconds) * v_seconds);

  insert into private.global_rate_limits as g (action, window_start)
  values (p_action, v_window)
  on conflict (action, window_start)
    do update set count = g.count + 1 where g.count < v_max
  returning g.count into v_count;

  delete from private.global_rate_limits
  where action = p_action and window_start < v_window;

  return case when v_count is null then -1 else v_max - v_count end;
end;
$$;
revoke all on function private.take_global_limit(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- The gate
-- ---------------------------------------------------------------------------
-- Member allowance first, so a member at their own cap never touches the
-- shared budget. If the shared budget is spent, raising rolls back the
-- member's count too: nobody loses an estimate they didn't get.
create or replace function public.claim_ai_meal()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_left integer;
begin
  if not exists (select 1 from public.profiles where id = v_uid and ai_meals_enabled_at is not null) then
    raise exception 'AI meals are off' using errcode = 'P0001', hint = 'ai_meals_off';
  end if;

  v_left := private.take_rate_limit(v_uid, 'ai_meal');
  if v_left < 0 then
    return -1;
  end if;

  if private.take_global_limit('ai_meal_global') < 0 then
    raise exception 'AI budget spent for today' using errcode = 'P0001', hint = 'ai_budget_spent';
  end if;

  return v_left;
end;
$$;
revoke all on function public.claim_ai_meal() from public, anon;
grant execute on function public.claim_ai_meal() to authenticated;

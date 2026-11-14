-- Request limits, and AI-estimated meals.
--
-- Rate limiting lives in Postgres (docs/adr/0006-rate-limits-in-postgres.md):
-- a limit enforced here can't be bypassed by calling the Supabase API directly
-- with the publishable key, which a limiter in the Next.js layer can. One
-- fixed-window counter table serves every limit, including the daily cap on
-- AI meal estimates, so no extra service is needed.
--
-- Backward compatible (expand only): new table, new functions, a new enum
-- value and two nullable columns. The previous app version keeps working.

-- ---------------------------------------------------------------------------
-- Fixed-window counters
-- ---------------------------------------------------------------------------
create table public.rate_limits (
  user_id uuid not null references public.profiles (id) on delete cascade,
  action text not null,
  window_start timestamptz not null,
  count integer not null default 1,
  primary key (user_id, action, window_start)
);

-- No policies and no grants: only the SECURITY DEFINER functions below touch it.
alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;

-- The limits themselves. Kept in one place so they're easy to review.
create function private.rate_limit_rule(p_action text, out max_count integer, out window_seconds integer)
language sql
immutable
set search_path = ''
as $$
  select r.max_count, r.window_seconds
  from (values
    ('ai_meal',     20, 86400), -- Gemini free tier is shared by everyone
    ('food_search', 90, 60),    -- USDA proxy: debounced typing, not scraping
    ('comment',     30, 600),
    ('follow',      60, 3600),
    ('like',       300, 3600)
  ) as r (action, max_count, window_seconds)
  where r.action = p_action;
$$;

-- Count one use. Returns how many are left in the current window, or -1 when
-- the limit is already reached (nothing is counted in that case).
create function private.take_rate_limit(p_user uuid, p_action text)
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

  -- Windows are aligned to the epoch, so a daily limit resets at 00:00 UTC.
  v_window := to_timestamp(floor(extract(epoch from now()) / v_seconds) * v_seconds);

  insert into public.rate_limits as r (user_id, action, window_start)
  values (p_user, p_action, v_window)
  on conflict (user_id, action, window_start)
    do update set count = r.count + 1 where r.count < v_max
  returning r.count into v_count;

  -- Housekeeping: a member's expired windows go when they next use the action.
  delete from public.rate_limits
  where user_id = p_user and action = p_action and window_start < v_window;

  -- No row came back: the conflicting row was already at the limit.
  return case when v_count is null then -1 else v_max - v_count end;
end;
$$;

-- What the app calls. Always acts on the caller, so the worst a member can do
-- by calling it directly is use up their own allowance.
create function public.take_rate_limit(p_action text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_member() then
    raise exception 'members only' using errcode = '42501';
  end if;
  return private.take_rate_limit((select auth.uid()), p_action);
end;
$$;

revoke all on function private.rate_limit_rule(text) from public, anon, authenticated;
revoke all on function private.take_rate_limit(uuid, text) from public, anon, authenticated;
revoke all on function public.take_rate_limit(text) from public, anon;
grant execute on function public.take_rate_limit(text) to authenticated;

-- Reusable trigger: `execute function private.rate_limit_trigger('comment')`
-- on a table whose rows carry the acting member in `user_id`.
create function private.rate_limit_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.take_rate_limit(new.user_id, tg_argv[0]) < 0 then
    raise exception 'slow down' using errcode = 'P0001', hint = 'rate_limited';
  end if;
  return new;
end;
$$;
revoke all on function private.rate_limit_trigger() from public, anon, authenticated;

create trigger workout_likes_rate_limit
  before insert on public.workout_likes
  for each row execute function private.rate_limit_trigger('like');

-- follows carries the actor in follower_id, so it gets its own small trigger.
create function private.follows_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Invite redemption inserts accepted pairs; only count real requests.
  if new.status = 'pending' and private.take_rate_limit(new.follower_id, 'follow') < 0 then
    raise exception 'slow down' using errcode = 'P0001', hint = 'rate_limited';
  end if;
  return new;
end;
$$;
revoke all on function private.follows_rate_limit() from public, anon, authenticated;
create trigger follows_rate_limit
  before insert on public.follows
  for each row execute function private.follows_rate_limit();

-- ---------------------------------------------------------------------------
-- AI-estimated meals
-- ---------------------------------------------------------------------------

-- A fourth source for log entries: an estimate, not a database lookup.
alter type public.food_source add value if not exists 'ai';

-- Estimates have no external id, like custom foods. Compared as text because
-- a new enum value can't be used as an enum literal in the transaction that
-- adds it.
alter table public.food_logs drop constraint food_logs_source_ref;
alter table public.food_logs add constraint food_logs_source_ref
  check ((source::text in ('custom', 'ai')) = (external_id is null));

-- Opt-in: descriptions and photos go to Google, so each member turns this on
-- themselves after reading the disclosure. NULL = off. Server-stamped.
alter table public.profiles add column ai_meals_enabled_at timestamptz;

create function public.set_ai_meals(p_enabled boolean)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles
  set ai_meals_enabled_at = case when p_enabled then coalesce(ai_meals_enabled_at, now()) end
  where id = (select auth.uid());
$$;
revoke all on function public.set_ai_meals(boolean) from public, anon;
grant execute on function public.set_ai_meals(boolean) to authenticated;

-- Gate for one estimate: the member must have opted in, and it counts against
-- today's allowance. Returns estimates left today, or -1 when used up.
create function public.claim_ai_meal()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if not exists (select 1 from public.profiles where id = v_uid and ai_meals_enabled_at is not null) then
    raise exception 'AI meals are off' using errcode = 'P0001', hint = 'ai_meals_off';
  end if;
  return private.take_rate_limit(v_uid, 'ai_meal');
end;
$$;
revoke all on function public.claim_ai_meal() from public, anon;
grant execute on function public.claim_ai_meal() to authenticated;

-- Current training streak, computed in the database.
--
-- Home used to fetch 400 days of per-day activity just to count the streak in
-- JavaScript, and Profile used a shorter window, so long streaks disagreed
-- between the two screens. This returns one integer instead.
--
-- Same rule as src/features/consistency/streak.ts: consecutive days with at
-- least one completed set, ending today or yesterday (today isn't over yet,
-- so not having trained *yet* doesn't break the streak). Days are calendar
-- days in the member's own timezone.
--
-- Gaps and islands: within a run of consecutive days, `day - row_number()` is
-- constant, so grouping by it yields one row per run.

create function public.current_streak()
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  with me as (
    select p.id, p.timezone, (now() at time zone p.timezone)::date as today
    from public.profiles p
    where p.id = (select auth.uid())
  ),
  days as (
    select distinct (s.completed_at at time zone me.timezone)::date as day
    from public.workout_sets s, me
    where s.user_id = me.id
      and s.completed_at is not null
  ),
  runs as (
    select max(day) as last_day, count(*)::integer as length
    from (select day, day - (row_number() over (order by day))::integer as island from days) d
    group by island
  )
  select coalesce(
    (select r.length from runs r, me where r.last_day >= me.today - 1 order by r.last_day desc limit 1),
    0
  );
$$;

revoke all on function public.current_streak() from public, anon;
grant execute on function public.current_streak() to authenticated;

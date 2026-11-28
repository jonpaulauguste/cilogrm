-- Times the hot read paths as one benchmark member (bench_00: 20 followees).
-- Each query runs 30 times after 3 warm-ups; reported in milliseconds.
--
-- Run with: pnpm bench   (seeds first; local stack only)

\set QUIET on
\pset footer off
begin;

create function pg_temp.time_ms(p_sql text, p_runs integer default 30)
returns table (median_ms numeric, p95_ms numeric)
language plpgsql as $$
declare
  t timestamptz;
  samples numeric[] := '{}';
begin
  for i in 1 .. p_runs + 3 loop
    t := clock_timestamp();
    execute p_sql;
    if i > 3 then
      samples := samples || extract(epoch from clock_timestamp() - t)::numeric * 1000;
    end if;
  end loop;
  return query
    select round(percentile_cont(0.5) within group (order by s)::numeric, 2),
           round(percentile_cont(0.95) within group (order by s)::numeric, 2)
    from unnest(samples) s;
end;
$$;
grant execute on function pg_temp.time_ms(text, integer) to authenticated;

\o /dev/null
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from public.profiles where username = 'bench_00'), 'role', 'authenticated')::text,
  true);
\o
set local role authenticated;

create temp table results (query text, median_ms numeric, p95_ms numeric);

insert into results select 'feed: first page', * from pg_temp.time_ms('select * from public.feed()');
insert into results select 'feed: own profile', * from pg_temp.time_ms(
  format('select * from public.feed(%L)', (select id from public.profiles where username = 'bench_00')));
insert into results select 'activity_by_day: 400 days (old Home)', * from pg_temp.time_ms(
  'select * from public.activity_by_day(current_date - 400, current_date)');
insert into results select 'activity_by_day: 189 days (heatmap)', * from pg_temp.time_ms(
  'select * from public.activity_by_day(current_date - 189, current_date)');
insert into results select 'activity_by_day: today', * from pg_temp.time_ms(
  'select * from public.activity_by_day(current_date, current_date)');
insert into results select 'current_streak', * from pg_temp.time_ms('select public.current_streak()');
insert into results select 'logged_exercises', * from pg_temp.time_ms('select * from public.logged_exercises()');
insert into results select 'exercise_progress', * from pg_temp.time_ms(
  format('select * from public.exercise_progress(%L)',
    (select exercise_id from public.workout_sets where user_id = (select auth.uid()) limit 1)));
insert into results select 'member_profile', * from pg_temp.time_ms('select * from public.member_profile(''bench_00'')');

reset role;
\pset format aligned
select query, median_ms, p95_ms from results;
rollback;

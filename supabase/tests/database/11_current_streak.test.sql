-- current_streak(): same cases as src/features/consistency/streak.test.ts.
begin;
create extension if not exists pgtap with schema extensions;

select plan(6);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.test');
insert into public.profiles (id, username, timezone) values
  ('00000000-0000-0000-0000-00000000000a', 'alice', 'UTC'),
  ('00000000-0000-0000-0000-00000000000b', 'bob', 'Pacific/Kiritimati');

insert into public.workouts (id, user_id, name, started_at, ended_at) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000000a', 'Push', now() - interval '30 days', now() - interval '30 days'),
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-00000000000b', 'Push', now() - interval '30 days', now() - interval '30 days');

-- One completed set per day, `days_ago` days before today (UTC).
create function pg_temp.train(p_user uuid, p_workout uuid, p_days_ago integer[]) returns void
language sql as $$
  insert into public.workout_sets (workout_id, user_id, exercise_id, exercise_position, set_number, weight_kg, reps, completed_at)
  select p_workout, p_user, (select id from public.exercises where name = 'Bench Press (Barbell)'),
         0,
         ((select coalesce(max(set_number), 0) from public.workout_sets where workout_id = p_workout)
           + row_number() over ())::smallint,
         60, 5,
         date_trunc('day', now() at time zone 'UTC') at time zone 'UTC' - make_interval(days => d) + interval '12 hours'
  from unnest(p_days_ago) as d;
$$;

create function pg_temp.streak_for(p_user uuid) returns integer
language plpgsql as $$
declare v integer;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v := public.current_streak();
  reset role;
  return v;
end;
$$;

select is(pg_temp.streak_for('00000000-0000-0000-0000-00000000000a'), 0, 'zero with no history');

-- Today, yesterday and the day before: 3.
select pg_temp.train('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000f1', array[0, 1, 2]);
select is(pg_temp.streak_for('00000000-0000-0000-0000-00000000000a'), 3, 'counts consecutive days ending today');

-- A gap (day 3 missing) then older training: still 3.
select pg_temp.train('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000f1', array[4, 5, 6, 7]);
select is(pg_temp.streak_for('00000000-0000-0000-0000-00000000000a'), 3, 'breaks on a missed day');

-- Several sets on the same day count once.
select pg_temp.train('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000f1', array[1, 1]);
select is(pg_temp.streak_for('00000000-0000-0000-0000-00000000000a'), 3, 'a day counts once however many sets');

-- Another member's sets never count (security invoker, so RLS applies).
select is(pg_temp.streak_for('00000000-0000-0000-0000-00000000000b'), 0,
  'only the caller''s own sets count');

-- Bob lives at UTC+14. A set at 10:00 on his local "today" counts as today,
-- whatever the date is in UTC.
insert into public.workout_sets (workout_id, user_id, exercise_id, exercise_position, set_number, weight_kg, reps, completed_at)
values ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-00000000000b',
        (select id from public.exercises where name = 'Bench Press (Barbell)'), 0, 1, 60, 5,
        (((now() at time zone 'Pacific/Kiritimati')::date + time '10:00') at time zone 'Pacific/Kiritimati'));
select is(pg_temp.streak_for('00000000-0000-0000-0000-00000000000b'), 1,
  'uses the member''s own timezone for "today"');

select * from finish();
rollback;

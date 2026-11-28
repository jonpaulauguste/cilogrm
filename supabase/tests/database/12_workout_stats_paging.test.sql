-- Precomputed workout stats stay in step with sets; feed and Activity paging.
begin;
create extension if not exists pgtap with schema extensions;

select plan(17);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.test');
insert into public.profiles (id, username, timezone) values
  ('00000000-0000-0000-0000-00000000000a', 'alice', 'UTC'),
  ('00000000-0000-0000-0000-00000000000b', 'bob', 'UTC');
insert into public.follows (follower_id, followee_id, status) values
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a', 'accepted');

create temp table ids (name text primary key, id uuid);
grant select on ids to authenticated;
insert into ids select 'bench', id from public.exercises where name = 'Bench Press (Barbell)';

-- Alice benches three times: 80, then 85 (PR), then 85 (equal: no PR).
insert into public.workouts (id, user_id, name, started_at, ended_at) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000000a', 'Push', now() - interval '3 days', now() - interval '3 days' + interval '1 hour'),
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-00000000000a', 'Push', now() - interval '2 days', now() - interval '2 days' + interval '1 hour'),
  ('00000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-00000000000a', 'Push', now() - interval '1 day', now() - interval '1 day' + interval '1 hour');
insert into public.workout_sets (workout_id, user_id, exercise_id, exercise_position, set_number, weight_kg, reps, completed_at)
select w, '00000000-0000-0000-0000-00000000000a', (select id from ids where name = 'bench'), 0, n, kg, 5, now()
from (values
  ('00000000-0000-0000-0000-0000000000f1'::uuid, 1, 80),
  ('00000000-0000-0000-0000-0000000000f1', 2, 75),
  ('00000000-0000-0000-0000-0000000000f2', 1, 85),
  ('00000000-0000-0000-0000-0000000000f3', 1, 85)
) as t (w, n, kg);

create function pg_temp.prs() returns boolean[] language sql as $$
  select array_agg(is_pr order by ended_at) from public.workout_exercise_stats
  where user_id = '00000000-0000-0000-0000-00000000000a';
$$;

select is((select row(sets, best_weight_kg::int, volume_kg::int)::text from public.workout_exercise_stats
           where workout_id = '00000000-0000-0000-0000-0000000000f1'),
  row(2, 80, 775)::text, 'stats summarise a finished workout''s sets');
select is(pg_temp.prs(), array[false, true, false], 'PRs: first session never, then only a heavier best');

-- Editing a finished workout updates its stats and every later PR flag.
update public.workout_sets set weight_kg = 90
where workout_id = '00000000-0000-0000-0000-0000000000f1' and set_number = 1;
select is(pg_temp.prs(), array[false, false, false], 'a heavier earlier session takes the later PR away');

-- Deleting that session gives it back.
delete from public.workouts where id = '00000000-0000-0000-0000-0000000000f1';
select is(pg_temp.prs(), array[false, false], 'deleting history recomputes later PRs (f2 is now the first)');
select is((select count(*)::int from public.workout_exercise_stats where workout_id = '00000000-0000-0000-0000-0000000000f1'),
  0, 'stats of a deleted workout are removed');

-- A workout in progress has no stats until it is finished.
insert into public.workouts (id, user_id, name, started_at) values
  ('00000000-0000-0000-0000-0000000000f4', '00000000-0000-0000-0000-00000000000a', 'Push', now() - interval '30 minutes');
insert into public.workout_sets (workout_id, user_id, exercise_id, exercise_position, set_number, weight_kg, reps, completed_at)
values ('00000000-0000-0000-0000-0000000000f4', '00000000-0000-0000-0000-00000000000a', (select id from ids where name = 'bench'), 0, 1, 95, 5, now()),
       ('00000000-0000-0000-0000-0000000000f4', '00000000-0000-0000-0000-00000000000a', (select id from ids where name = 'bench'), 0, 2, 95, 5, null);
select is((select count(*)::int from public.workout_exercise_stats where workout_id = '00000000-0000-0000-0000-0000000000f4'),
  0, 'no stats while a workout is in progress');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select public.finish_workout('00000000-0000-0000-0000-0000000000f4');
select is((select row(sets, is_pr)::text from public.workout_exercise_stats where workout_id = '00000000-0000-0000-0000-0000000000f4'),
  row(1, true)::text, 'finishing computes stats from completed sets only, with the PR flag');

-- Stats are written by the database, never by members.
select throws_ok($$insert into public.workout_exercise_stats (workout_id, user_id, exercise_id, exercise_position, ended_at, sets, volume_kg)
  values ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-00000000000a', (select id from ids where name = 'bench'), 9, now(), 1, 0)$$,
  '42501', null, 'members cannot write stats');
select is((select count(*)::int from public.workout_exercise_stats), 3, 'alice reads her own stats');

-- Bob (an approved follower) can't read the table, only the feed summary.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select is((select count(*)::int from public.workout_exercise_stats), 0, 'other members'' stats are not readable directly');
select is((select array_agg(e ->> 'pr' order by f.ended_at) from public.feed() f, jsonb_array_elements(f.exercises) e),
  array['false', 'false', 'true'], 'the feed reports stored PR flags');
reset role;

-- ---------------------------------------------------------------------------
-- Paging: three posts share one ended_at; the cursor must not skip or repeat.
-- ---------------------------------------------------------------------------
insert into public.workouts (id, user_id, name, started_at, ended_at)
select ('00000000-0000-0000-0000-0000000001' || lpad(i::text, 2, '0'))::uuid, '00000000-0000-0000-0000-00000000000a',
       'Tie', timestamptz '2026-01-01 10:00Z', timestamptz '2026-01-01 11:00Z'
from generate_series(1, 3) i;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);

create temp table pages (page int, workout_id uuid, ended_at timestamptz);
insert into pages select 1, workout_id, ended_at from public.feed(p_limit => 4);
insert into pages select 2, f.workout_id, f.ended_at from public.feed(
  p_before => (select ended_at from pages where page = 1 order by ended_at, workout_id limit 1),
  p_before_id => (select workout_id from pages where page = 1 order by ended_at, workout_id limit 1),
  p_limit => 4) f;

select is((select count(*)::int from pages), 6, 'two pages cover all six posts');
select is((select count(distinct workout_id)::int from pages), 6, 'no post appears twice across pages');
select is((select count(*)::int from public.feed(p_before => timestamptz '2026-01-01 11:00Z')), 0,
  'a timestamp-only cursor still works (strictly older)');

-- Activity: bob likes two posts; alice pages back past the newest.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
reset role;
insert into public.workout_likes (workout_id, user_id, created_at) values
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-00000000000b', now() - interval '2 hours'),
  ('00000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-00000000000b', now() - interval '1 hour');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select is((select count(*)::int from public.activity() where kind = 'like'), 2, 'activity lists both likes');
select is((select count(*)::int from public.activity(now() - interval '90 minutes') where kind = 'like'), 1,
  'activity(p_before) returns only older events');

-- Two events at the same instant: the key cursor pages past one to the other.
reset role;
update public.workout_likes set created_at = timestamptz '2026-06-01 12:00Z'
where user_id = '00000000-0000-0000-0000-00000000000b';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select is(
  (select count(*)::int from public.activity(
     timestamptz '2026-06-01 12:00Z',
     (select kind || ':' || actor_id || ':' || coalesce(workout_id::text, '')
      from public.activity() where kind = 'like' order by workout_id desc limit 1))
   where kind = 'like'),
  1, 'a tied timestamp pages by key: the other like is still returned');

select * from finish();
rollback;

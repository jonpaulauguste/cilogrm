-- Progress: per-exercise history, and PR flags in the feed.
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.test');
insert into public.profiles (id, username, timezone) values
  ('00000000-0000-0000-0000-00000000000a', 'alice', 'UTC'),
  ('00000000-0000-0000-0000-00000000000b', 'bob', 'UTC');

create temp table ids (name text primary key, id uuid);
grant select, insert on ids to authenticated;
insert into ids select 'bench', id from public.exercises where name = 'Bench Press (Barbell)';
insert into ids select 'pullup', id from public.exercises where name = 'Pull-up';

-- Alice: three finished sessions, a week apart.
--   1: bench 80x5, 80x5        pull-ups 8
--   2: bench 85x5, 60x15       pull-ups 8   (bench PR; 60x15 is too many reps for a 1RM estimate)
--   3: bench 85x3              pull-ups 10  (pull-up PR; bench equals, so no PR)
insert into public.workouts (id, user_id, name, started_at, ended_at) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000000a', 'Push', now() - interval '15 days', now() - interval '14 days'),
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-00000000000a', 'Push', now() - interval '8 days', now() - interval '7 days'),
  ('00000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-00000000000a', 'Push', now() - interval '2 hours', now() - interval '1 hour');
insert into public.workout_sets (workout_id, user_id, exercise_id, exercise_position, set_number, weight_kg, reps, completed_at)
select w, '00000000-0000-0000-0000-00000000000a', (select id from ids where name = ex), pos, n, kg, reps, now()
from (values
  ('00000000-0000-0000-0000-0000000000f1'::uuid, 'bench', 0, 1, 80, 5),
  ('00000000-0000-0000-0000-0000000000f1', 'bench', 0, 2, 80, 5),
  ('00000000-0000-0000-0000-0000000000f1', 'pullup', 1, 1, null, 8),
  ('00000000-0000-0000-0000-0000000000f2', 'bench', 0, 1, 85, 5),
  ('00000000-0000-0000-0000-0000000000f2', 'bench', 0, 2, 60, 15),
  ('00000000-0000-0000-0000-0000000000f2', 'pullup', 1, 1, null, 8),
  ('00000000-0000-0000-0000-0000000000f3', 'bench', 0, 1, 85, 3),
  ('00000000-0000-0000-0000-0000000000f3', 'pullup', 1, 1, null, 10)
) as t (w, ex, pos, n, kg, reps);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

select is((select count(*)::int from public.exercise_progress((select id from ids where name = 'bench'))), 3,
  'one row per finished workout');
select is((select array_agg(best_weight_kg::int order by day) from public.exercise_progress((select id from ids where name = 'bench'))),
  array[80, 85, 85], 'best set per session, oldest first');
select is((select est_1rm_kg from public.exercise_progress((select id from ids where name = 'bench')) order by day limit 1),
  93.33, 'Epley: 80 x 5 -> 93.33');
select is((select est_1rm_kg from public.exercise_progress((select id from ids where name = 'bench')) order by day offset 1 limit 1),
  99.17, 'sets above 12 reps are ignored for the estimate (85 x 5, not 60 x 15)');
select is((select volume_kg::int from public.exercise_progress((select id from ids where name = 'bench')) order by day offset 1 limit 1),
  1325, 'volume counts every set (85x5 + 60x15)');
select is((select array_agg(max_reps order by day) from public.exercise_progress((select id from ids where name = 'pullup'))),
  array[8, 8, 10], 'bodyweight exercises track reps');
select is((select count(*)::int from public.logged_exercises()), 2, 'the index lists each logged exercise once');
select is((select workouts from public.logged_exercises() where name = 'Pull-up'), 3, 'with its session count');

-- PR flags, newest post first: [bench, pull-up] per post.
select is((select array_agg(e ->> 'pr' order by ord) from public.feed() f, jsonb_array_elements(f.exercises) with ordinality as x (e, ord)
           where f.workout_id = '00000000-0000-0000-0000-0000000000f3'),
  array['false', 'true'], 'equalling a best is not a PR; more reps on a bodyweight lift is');
select is((select array_agg(e ->> 'pr' order by ord) from public.feed() f, jsonb_array_elements(f.exercises) with ordinality as x (e, ord)
           where f.workout_id = '00000000-0000-0000-0000-0000000000f2'),
  array['true', 'false'], 'a heavier best set is a PR');
select is((select array_agg(e ->> 'pr' order by ord) from public.feed() f, jsonb_array_elements(f.exercises) with ordinality as x (e, ord)
           where f.workout_id = '00000000-0000-0000-0000-0000000000f1'),
  array['false', 'false'], 'a first session is a baseline, not a PR');
reset role;

-- Bob can't read alice's history.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select is((select count(*)::int from public.exercise_progress((select id from ids where name = 'bench'))), 0,
  'progress is owner-only');
reset role;

select * from finish();
rollback;

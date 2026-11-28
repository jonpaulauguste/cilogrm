-- save_sets: idempotent client-id upserts, reordering, ownership; empty workouts.
begin;
create extension if not exists pgtap with schema extensions;

select plan(10);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.test');
insert into public.profiles (id, username, timezone) values
  ('00000000-0000-0000-0000-00000000000a', 'alice', 'UTC'),
  ('00000000-0000-0000-0000-00000000000b', 'bob', 'UTC');

create temp table ids (name text primary key, id uuid);
grant select, insert on ids to authenticated;
insert into ids select 'bench', id from public.exercises where name = 'Bench Press (Barbell)';
insert into ids select 'row', id from public.exercises where name = 'Bent Over Row (Barbell)';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

insert into ids select 'w', public.start_empty_workout();
select is((select name from public.workouts where id = (select id from ids where name = 'w')), 'Workout',
  'an empty workout starts without a routine');
select throws_ok($$select public.start_empty_workout()$$, 'P0001', null, 'still one active workout at a time');

create function pg_temp.sets(p jsonb) returns void language sql as $$
  select public.save_sets((select id from ids where name = 'w'), p);
$$;
grant execute on function pg_temp.sets(jsonb) to authenticated;

-- Two exercises, client-made ids.
select pg_temp.sets(jsonb_build_array(
  jsonb_build_object('id', '00000000-0000-0000-0000-0000000000a1', 'exercise_id', (select id from ids where name = 'bench'), 'position', 0, 'set_number', 1, 'weight_kg', 60, 'reps', 8, 'done', true),
  jsonb_build_object('id', '00000000-0000-0000-0000-0000000000a2', 'exercise_id', (select id from ids where name = 'row'), 'position', 1, 'set_number', 1, 'weight_kg', 50, 'reps', 10, 'done', false)
));
-- The same save again (a retry) changes nothing.
select pg_temp.sets(jsonb_build_array(
  jsonb_build_object('id', '00000000-0000-0000-0000-0000000000a1', 'exercise_id', (select id from ids where name = 'bench'), 'position', 0, 'set_number', 1, 'weight_kg', 60, 'reps', 8, 'done', true),
  jsonb_build_object('id', '00000000-0000-0000-0000-0000000000a2', 'exercise_id', (select id from ids where name = 'row'), 'position', 1, 'set_number', 1, 'weight_kg', 50, 'reps', 10, 'done', false)
));
select is((select count(*)::int from public.workout_sets), 2, 'a retried save is idempotent');
select ok((select completed_at is not null from public.workout_sets where id = '00000000-0000-0000-0000-0000000000a1'),
  'ticked sets get a completion time');

-- Swap the two exercises in one save (needs the deferred unique check).
select pg_temp.sets(jsonb_build_array(
  jsonb_build_object('id', '00000000-0000-0000-0000-0000000000a1', 'exercise_id', (select id from ids where name = 'bench'), 'position', 1, 'set_number', 1, 'weight_kg', 60, 'reps', 8, 'done', true, 'rpe', 8.5),
  jsonb_build_object('id', '00000000-0000-0000-0000-0000000000a2', 'exercise_id', (select id from ids where name = 'row'), 'position', 0, 'set_number', 1, 'weight_kg', 50, 'reps', 10, 'done', false)
));
select is((select exercise_position::int from public.workout_sets where id = '00000000-0000-0000-0000-0000000000a1'), 1,
  'exercises can swap positions in one save');
select is((select rpe from public.workout_sets where id = '00000000-0000-0000-0000-0000000000a1'), 8.5, 'RPE is stored');

select throws_ok($$select pg_temp.sets(jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'exercise_id', (select id from ids where name = 'bench'), 'position', 2, 'set_number', 1, 'rpe', 7.3, 'done', false)))$$,
  '23514', null, 'RPE is 6 to 10 in half steps');

-- Deleting by id.
select public.save_sets((select id from ids where name = 'w'), '[]', array['00000000-0000-0000-0000-0000000000a2'::uuid]);
select is((select count(*)::int from public.workout_sets), 1, 'removed sets are deleted');

-- Bob can't write into Alice's workout, or take over her set ids.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select throws_ok($$select pg_temp.sets(jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'exercise_id', (select id from ids where name = 'bench'), 'position', 0, 'set_number', 2, 'done', false)))$$,
  null, null, 'another member''s workout is refused');
reset role;
select is((select count(*)::int from public.workout_sets), 1, 'and nothing was written');

select * from finish();
rollback;

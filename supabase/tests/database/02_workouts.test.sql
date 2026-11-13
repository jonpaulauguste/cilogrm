-- Routines, workouts and sets: ownership isolation + the logging functions.
begin;
create extension if not exists pgtap with schema extensions;

select plan(22);

-- Fixtures (as postgres): alice and bob are members; mallory only signed in.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'mallory@example.test');
insert into public.profiles (id, username, timezone) values
  ('00000000-0000-0000-0000-00000000000a', 'alice', 'America/New_York'),
  ('00000000-0000-0000-0000-00000000000b', 'bob', 'Asia/Tokyo');

create temp table ids (name text primary key, id uuid);
grant select, insert on ids to authenticated;
insert into ids select 'bench', id from public.exercises where name = 'Bench Press (Barbell)';
insert into ids select 'row', id from public.exercises where name = 'Seated Cable Row';

-- ---------------------------------------------------------------------------
-- Alice builds a routine and logs a session
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

select ok((select count(*) from public.exercises where owner_id is null) >= 50, 'members can read the catalog');
select throws_ok($$insert into public.exercises (name, owner_id) values ('Hack', null)$$, '42501', null,
  'members cannot add to the shared catalog');
select lives_ok($$insert into public.exercises (name, owner_id) values ('Zercher Squat', '00000000-0000-0000-0000-00000000000a')$$,
  'members can add a custom exercise');

insert into ids select 'push', public.save_routine(' Push ',
  jsonb_build_array(
    jsonb_build_object('exercise_id', (select id from ids where name = 'bench'), 'target_sets', 2, 'target_reps', 8)), null);
select is((select name from public.routines where id = (select id from ids where name = 'push')), 'Push',
  'save_routine creates the routine (name trimmed)');
select is((select count(*)::int from public.routine_exercises), 1, 'with its exercises');

insert into ids select 'w1', public.start_workout((select id from ids where name = 'push'));
select is((select count(*)::int from public.workout_sets where workout_id = (select id from ids where name = 'w1')), 2,
  'start_workout creates one row per target set');
select is((select reps from public.workout_sets where workout_id = (select id from ids where name = 'w1') and set_number = 1),
  8::smallint, 'first session prefills the routine''s target reps');
select throws_ok(format($$select public.start_workout(%L)$$, (select id from ids where name = 'push')),
  'P0001', 'finish your current workout first', 'only one workout can be in progress');

update public.workout_sets set weight_kg = 80, reps = 6, completed_at = now()
  where workout_id = (select id from ids where name = 'w1') and set_number = 1;
select lives_ok(format($$select public.finish_workout(%L)$$, (select id from ids where name = 'w1')), 'finish_workout');
select is((select count(*)::int from public.workout_sets where workout_id = (select id from ids where name = 'w1')), 1,
  'unlogged sets are dropped on finish');

insert into ids select 'w2', public.start_workout((select id from ids where name = 'push'));
select is(
  (select row(weight_kg, reps)::text from public.workout_sets where workout_id = (select id from ids where name = 'w2') and set_number = 1),
  row(80.00::numeric(6,2), 6::smallint)::text, 'next session prefills last time''s weight and reps');
select is((select sum(sets)::int from public.activity_by_day(current_date - 7, current_date + 1)), 1,
  'activity_by_day counts logged sets');
reset role;

-- ---------------------------------------------------------------------------
-- Bob: a different member must see none of it and touch none of it
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);

select is((select count(*)::int from public.routines), 0, 'bob cannot see alice''s routines');
select is((select count(*)::int from public.workouts), 0, 'bob cannot see alice''s workouts');
select is((select count(*)::int from public.workout_sets), 0, 'bob cannot see alice''s sets');
select is((select count(*)::int from public.exercises where name = 'Zercher Squat'), 0,
  'bob cannot see alice''s custom exercises');
select is((select count(*)::int from public.previous_sets(array[(select id from ids where name = 'bench')])), 0,
  'previous_sets never returns another member''s history');
select throws_ok(
  format($$insert into public.workout_sets (workout_id, user_id, exercise_id, exercise_position, set_number)
           values (%L, '00000000-0000-0000-0000-00000000000a', %L, 0, 9)$$,
         (select id from ids where name = 'w2'), (select id from ids where name = 'bench')),
  '42501', null, 'bob cannot add sets to alice''s workout as alice');
select throws_ok(
  format($$insert into public.workout_sets (workout_id, user_id, exercise_id, exercise_position, set_number)
           values (%L, '00000000-0000-0000-0000-00000000000b', %L, 0, 9)$$,
         (select id from ids where name = 'w2'), (select id from ids where name = 'bench')),
  '23503', null, 'bob cannot attach his own set to alice''s workout (composite FK)');
select throws_ok(format($$select public.start_workout(%L)$$, (select id from ids where name = 'push')),
  'P0002', 'routine not found', 'bob cannot start alice''s routine');
reset role;

-- ---------------------------------------------------------------------------
-- Mallory: signed in, not a member → nothing at all, not even the catalog
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select is((select count(*)::int from public.exercises), 0, 'non-members cannot read the catalog');
select throws_ok($$select public.save_routine('x', '[]'::jsonb)$$, '22023', null, 'empty routines are rejected');
reset role;

select * from finish();
rollback;

-- Account deletion and quotas.
begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.test');
insert into public.profiles (id, username, invited_by) values
  ('00000000-0000-0000-0000-00000000000a', 'alice', null),
  ('00000000-0000-0000-0000-00000000000b', 'bob', '00000000-0000-0000-0000-00000000000a');
insert into public.follows (follower_id, followee_id, status, accepted_at) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', 'accepted', now()),
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a', 'accepted', now());

-- Alice owns a row in every member table, including the awkward case: sets
-- that reference her own custom exercise (an ON DELETE RESTRICT foreign key).
insert into public.exercises (id, owner_id, name) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000a', 'Alice Special');
insert into public.routines (id, user_id, name) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a', 'Push');
insert into public.routine_exercises (routine_id, user_id, exercise_id, position) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000e1', 0);
insert into public.workouts (id, user_id, name, started_at, ended_at) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000000a', 'Push', now() - interval '2 hours', now() - interval '1 hour'),
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-00000000000b', 'Pull', now() - interval '2 hours', now() - interval '1 hour');
insert into public.workout_sets (workout_id, user_id, exercise_id, exercise_position, set_number, weight_kg, reps, completed_at) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000e1', 0, 1, 50, 5, now());
insert into public.workout_likes (workout_id, user_id) values
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-00000000000a');
insert into public.workout_comments (workout_id, user_id, body) values
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-00000000000a', 'Nice');
insert into public.custom_foods (user_id, name, kcal_100, protein_100, carbs_100, fat_100) values
  ('00000000-0000-0000-0000-00000000000a', 'Shake', 100, 10, 10, 2);
insert into public.food_logs (user_id, logged_on, meal, source, name, kcal_100, protein_100, carbs_100, fat_100, quantity_g) values
  ('00000000-0000-0000-0000-00000000000a', current_date, 'lunch', 'ai', 'Eggs', 144, 12.6, 0.7, 9.9, 200);
insert into public.body_stats (user_id, height_cm, weight_kg, birth_year, sex, activity, goal) values
  ('00000000-0000-0000-0000-00000000000a', 180, 80, 2000, 'male', 'moderate', 'maintain');
insert into public.rate_limits (user_id, action, window_start) values
  ('00000000-0000-0000-0000-00000000000a', 'comment', now());

select is((select source::text from public.food_logs), 'ai', 'AI estimates are a valid log source without an external id');

-- ---------------------------------------------------------------------------
-- Quotas
-- ---------------------------------------------------------------------------
insert into public.routines (user_id, name)
select '00000000-0000-0000-0000-00000000000b', 'R' || n from generate_series(1, 50) n;
insert into public.exercises (owner_id, name)
select '00000000-0000-0000-0000-00000000000b', 'E' || n from generate_series(1, 200) n;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select throws_ok($$insert into public.routines (user_id, name) values ('00000000-0000-0000-0000-00000000000b', 'One more')$$,
  'P0001', 'routine limit reached', 'the 51st routine is refused');
select throws_ok($$insert into public.exercises (owner_id, name) values ('00000000-0000-0000-0000-00000000000b', 'One more')$$,
  'P0001', 'custom exercise limit reached', 'the 201st custom exercise is refused');
reset role;

-- ---------------------------------------------------------------------------
-- Deletion
-- ---------------------------------------------------------------------------
set local role anon;
select throws_ok('select public.delete_account()', '42501', null, 'anonymous visitors cannot call delete_account');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select throws_ok($$delete from auth.users where id = '00000000-0000-0000-0000-00000000000b'$$, '42501', null,
  'members cannot delete auth users directly');
select lives_ok('select public.delete_account()', 'alice deletes her account (custom-exercise sets included)');
reset role;

select is((select count(*)::int from auth.users where id = '00000000-0000-0000-0000-00000000000a'), 0, 'her auth user is gone');
select is((select count(*)::int from public.profiles where id = '00000000-0000-0000-0000-00000000000a'), 0, 'her profile is gone');
select is(
  (select count(*)::int from public.workouts where user_id = '00000000-0000-0000-0000-00000000000a')
  + (select count(*)::int from public.workout_sets where user_id = '00000000-0000-0000-0000-00000000000a')
  + (select count(*)::int from public.routines where user_id = '00000000-0000-0000-0000-00000000000a')
  + (select count(*)::int from public.routine_exercises where user_id = '00000000-0000-0000-0000-00000000000a')
  + (select count(*)::int from public.exercises where owner_id = '00000000-0000-0000-0000-00000000000a'),
  0, 'no training data remains');
select is(
  (select count(*)::int from public.custom_foods where user_id = '00000000-0000-0000-0000-00000000000a')
  + (select count(*)::int from public.food_logs where user_id = '00000000-0000-0000-0000-00000000000a')
  + (select count(*)::int from public.body_stats where user_id = '00000000-0000-0000-0000-00000000000a')
  + (select count(*)::int from public.rate_limits where user_id = '00000000-0000-0000-0000-00000000000a'),
  0, 'no nutrition, body or counter data remains');
select is(
  (select count(*)::int from public.follows)
  + (select count(*)::int from public.workout_likes)
  + (select count(*)::int from public.workout_comments),
  0, 'her follows, likes and comments are gone from other people''s posts');

-- Bob is untouched, apart from losing the link to his inviter.
select is((select count(*)::int from public.profiles where username = 'bob'), 1, 'bob still exists');
select is((select invited_by from public.profiles where username = 'bob'), null, 'his inviter reference is cleared');
select is((select count(*)::int from public.workouts where user_id = '00000000-0000-0000-0000-00000000000b'), 1,
  'and his workouts are intact');

select * from finish();
rollback;

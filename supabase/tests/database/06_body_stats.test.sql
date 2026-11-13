-- Body stats are health data: strictly owner-only, even for mutual followers.
begin;
create extension if not exists pgtap with schema extensions;

select plan(8);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.test');
insert into public.profiles (id, username) values
  ('00000000-0000-0000-0000-00000000000a', 'alice'),
  ('00000000-0000-0000-0000-00000000000b', 'bob');
insert into public.follows (follower_id, followee_id, status, accepted_at) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', 'accepted', now()),
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a', 'accepted', now());

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select lives_ok($$
  insert into public.body_stats (height_cm, weight_kg, birth_year, sex, activity, goal)
  values (178, 80, 1999, 'male', 'moderate', 'cut')
$$, 'alice saves her stats');
select lives_ok($$
  insert into public.body_stats (height_cm, weight_kg, birth_year, sex, activity, goal)
  values (178, 79.5, 1999, 'male', 'moderate', 'cut')
  on conflict (user_id) do update set weight_kg = excluded.weight_kg
$$, 'and updates them with an upsert');
-- Exactly what supabase-js .upsert() sends: every column in SET.
select lives_ok($$
  insert into public.body_stats (height_cm, weight_kg, birth_year, sex, activity, goal)
  values (178, 79.5, 1999, 'male', 'moderate', 'cut')
  on conflict (user_id) do update set height_cm = excluded.height_cm, weight_kg = excluded.weight_kg,
    birth_year = excluded.birth_year, sex = excluded.sex, activity = excluded.activity, goal = excluded.goal
$$, 'a full-row upsert (as the app sends it) works');
select throws_ok($$update public.body_stats set updated_at = '2000-01-01'$$, '42501', null,
  'updated_at is server-owned');
select is((select weight_kg from public.body_stats), 79.50, 'one row per member');
select throws_ok($$
  update public.body_stats set weight_kg = 5
$$, '23514', null, 'implausible values are rejected');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select is((select count(*)::int from public.body_stats), 0, 'a mutual follower cannot read them');
with u as (update public.body_stats set weight_kg = 100 returning 1)
select is(count(*)::int, 0, 'or change them') from u;
reset role;

select * from finish();
rollback;

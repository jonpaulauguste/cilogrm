-- Food log and custom foods: owner-only access, generated totals, helpers, limits.
begin;
create extension if not exists pgtap with schema extensions;

select plan(20);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.test'),
  ('00000000-0000-0000-0000-00000000000d', 'mallory@example.test');
insert into public.profiles (id, username) values
  ('00000000-0000-0000-0000-00000000000a', 'alice'),
  ('00000000-0000-0000-0000-00000000000b', 'bob');
-- Alice and bob follow each other: food logs must stay private regardless.
insert into public.follows (follower_id, followee_id, status, accepted_at) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', 'accepted', now()),
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a', 'accepted', now());

create temp table ids (name text primary key, id uuid);
grant select, insert on ids to authenticated;

-- ---------------------------------------------------------------------------
-- Alice logs food
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

select lives_ok($$
  insert into public.food_logs (logged_on, meal, source, external_id, name, kcal_100, protein_100, carbs_100, fat_100, quantity_g)
  values ('2026-11-12', 'breakfast', 'usda', '2038865', 'Greek yogurt', 80, 8.7, 10.7, 0, 150)
$$, 'alice logs a USDA food');
select is((select row(kcal, protein_g, carbs_g, fat_g)::text from public.food_logs),
  row(120.0, 13.1, 16.1, 0.0)::text, 'entry totals are generated from quantity × per-100 g');
select is((select user_id from public.food_logs), '00000000-0000-0000-0000-00000000000a'::uuid,
  'user_id defaults to the caller');

with x as (
  insert into public.custom_foods (name, kcal_100, protein_100, carbs_100, fat_100, serving_g, serving_label)
  values ('Overnight oats', 150, 6, 22, 4, 250, '1 jar') returning id)
insert into ids select 'oats', id from x;
select lives_ok(format($$
  insert into public.food_logs (logged_on, meal, source, custom_food_id, name, kcal_100, protein_100, carbs_100, fat_100, quantity_g)
  values ('2026-11-12', 'lunch', 'custom', %L, 'Overnight oats', 150, 6, 22, 4, 250)
$$, (select id from ids where name = 'oats')), 'alice logs her custom food');

update public.food_logs set quantity_g = 300 where name = 'Overnight oats';
select is((select kcal from public.food_logs where name = 'Overnight oats'), 450.0,
  'changing the amount updates the totals');
select throws_ok($$update public.food_logs set kcal_100 = 1 where name = 'Overnight oats'$$,
  '42501', null, 'the macro snapshot cannot be edited');
select throws_ok($$
  insert into public.food_logs (logged_on, meal, source, name, kcal_100, protein_100, carbs_100, fat_100, quantity_g)
  values ('2026-11-12', 'snack', 'usda', 'No id', 100, 1, 1, 1, 100)
$$, '23514', null, 'external foods need an external id');
select throws_ok($$
  insert into public.food_logs (logged_on, meal, source, external_id, name, kcal_100, protein_100, carbs_100, fat_100, quantity_g)
  values ('2026-11-12', 'snack', 'usda', '1', 'Huge', 100, 1, 1, 1, 9000)
$$, '23514', null, 'absurd quantities are rejected');

select is(public.copy_food_day('2026-11-12', '2026-11-13'), 2, 'copy yesterday copies every entry');
select is((select count(*)::int from public.food_logs where logged_on = '2026-11-13'), 2, 'copies land on the target day');
select throws_ok($$select public.copy_food_day('2026-11-13', '2026-11-13')$$, 'P0001', null,
  'copying a day onto itself is rejected');

select is((select count(*)::int from public.recent_foods()), 2, 'recent foods are one row per food');
select is((select times from public.recent_foods() where name = 'Greek yogurt'), 2, 'with how often it was logged');
select is((select last_quantity_g from public.recent_foods() where name = 'Overnight oats'), 300.0,
  'and the amount used last time');
reset role;

-- ---------------------------------------------------------------------------
-- Bob (a mutual follower) sees none of it
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select is((select count(*)::int from public.food_logs), 0, 'followers cannot read your food log');
select is((select count(*)::int from public.custom_foods), 0, 'or your custom foods');
select is((select count(*)::int from public.recent_foods()), 0, 'or your recent foods');
select throws_ok(format($$
  insert into public.food_logs (logged_on, meal, source, custom_food_id, name, kcal_100, protein_100, carbs_100, fat_100, quantity_g)
  values ('2026-11-12', 'lunch', 'custom', %L, 'Stolen oats', 150, 6, 22, 4, 250)
$$, (select id from ids where name = 'oats')), '42501', null, 'bob cannot reference alice''s custom food');
with d as (delete from public.food_logs returning 1) select is(count(*)::int, 0, 'bob cannot delete alice''s entries') from d;
reset role;

-- ---------------------------------------------------------------------------
-- Mallory: signed in, not a member
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}', true);
select throws_ok($$
  insert into public.custom_foods (name, kcal_100, protein_100, carbs_100, fat_100) values ('x', 1, 1, 1, 1)
$$, '42501', null, 'non-members cannot create foods');
reset role;

select * from finish();
rollback;

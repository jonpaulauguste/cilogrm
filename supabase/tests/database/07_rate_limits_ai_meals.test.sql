-- Request limits and the AI meal gate.
begin;
create extension if not exists pgtap with schema extensions;

select plan(22);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.test'),
  ('00000000-0000-0000-0000-00000000000d', 'mallory@example.test');
insert into public.profiles (id, username) values
  ('00000000-0000-0000-0000-00000000000a', 'alice'),
  ('00000000-0000-0000-0000-00000000000b', 'bob');

select ok((select relrowsecurity from pg_class where oid = 'public.rate_limits'::regclass), 'RLS on rate_limits');

-- ---------------------------------------------------------------------------
-- Alice
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

select throws_ok('select * from public.rate_limits', '42501', null, 'members cannot read the counters');
select throws_ok($$insert into public.rate_limits (user_id, action, window_start) values
  ('00000000-0000-0000-0000-00000000000a', 'ai_meal', now())$$, '42501', null, 'or write them');
select throws_ok($$select private.take_rate_limit('00000000-0000-0000-0000-00000000000b', 'ai_meal')$$,
  '42501', null, 'or spend another member''s allowance');
select throws_ok($$select public.take_rate_limit('made_up')$$, '22023', null, 'unknown actions are rejected');

-- AI meals are opt-in.
select throws_ok('select public.claim_ai_meal()', 'P0001', 'AI meals are off', 'no estimates before opting in');
select lives_ok('select public.set_ai_meals(true)', 'alice opts in');
select isnt((select ai_meals_enabled_at from public.profiles), null, 'opting in is stamped server-side');
select throws_ok($$update public.profiles set ai_meals_enabled_at = now()$$, '42501', null,
  'the opt-in column cannot be written directly');
select is(public.claim_ai_meal(), 7, 'first estimate leaves 7 of 8');
reset role;

-- Jump to the last allowed use rather than calling it 8 times.
update public.rate_limits set count = 7
  where user_id = '00000000-0000-0000-0000-00000000000a' and action = 'ai_meal';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select is(public.claim_ai_meal(), 0, 'the 8th estimate is allowed');
select is(public.claim_ai_meal(), -1, 'the 9th is refused');
select is(public.claim_ai_meal(), -1, 'and stays refused');
select lives_ok('select public.set_ai_meals(false)', 'alice opts out');
select throws_ok('select public.claim_ai_meal()', 'P0001', 'AI meals are off', 'opting out closes the gate again');
reset role;

select is((select count from public.rate_limits where action = 'ai_meal'), 8,
  'refused attempts are not counted past the limit');

select is((select count from private.global_rate_limits where action = 'ai_meal_global'), 2,
  'the project budget counts only estimates that were granted');

-- ---------------------------------------------------------------------------
-- Bob: the project-wide budget
-- ---------------------------------------------------------------------------
-- Pretend the rest of the project has used all but one estimate today.
update private.global_rate_limits set count = 199 where action = 'ai_meal_global';
update public.profiles set ai_meals_enabled_at = now() where id = '00000000-0000-0000-0000-00000000000b';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select throws_ok('select * from private.global_rate_limits', '42501', null, 'members cannot read the project counter');
select is(public.claim_ai_meal(), 7, 'the last estimate in the budget is granted');
select throws_ok('select public.claim_ai_meal()', 'P0001', 'AI budget spent for today',
  'then the project is out for everyone');
reset role;

select is((select count from public.rate_limits
  where user_id = '00000000-0000-0000-0000-00000000000b' and action = 'ai_meal'), 1,
  'a refusal for the project budget does not cost the member an estimate');

-- ---------------------------------------------------------------------------
-- Mallory: signed in, not a member
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}', true);
select throws_ok($$select public.take_rate_limit('food_search')$$, '42501', null, 'non-members have no allowance');
reset role;

select * from finish();
rollback;

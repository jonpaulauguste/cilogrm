-- Membership + invite gate: every rule in 20261113150000_profiles_and_invites.sql
-- is exercised from the point of view of the role that would attack it.
begin;
create extension if not exists pgtap with schema extensions;

select plan(32);

-- ---------------------------------------------------------------------------
-- Fixtures (as postgres): three Google-authenticated users, none members yet.
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'mallory@example.test');

-- Codes are returned once in plaintext; keep them in a temp table for the test.
create temp table codes (name text primary key, code text not null);
grant select, insert on codes to authenticated;
insert into codes values ('bootstrap', private.admin_create_invite(1::smallint));
insert into codes values ('expired', private.admin_create_invite(1::smallint));
update public.invites set expires_at = now() - interval '1 minute'
  where code_hash = private.hash_invite_code((select code from codes where name = 'expired'));

-- ---------------------------------------------------------------------------
-- Structure
-- ---------------------------------------------------------------------------
select ok((select relrowsecurity from pg_class where oid = 'public.profiles'::regclass), 'RLS on profiles');
select ok((select relrowsecurity from pg_class where oid = 'public.invites'::regclass), 'RLS on invites');
select matches((select code from codes where name = 'bootstrap'),
  '^[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$', 'codes are 12 unambiguous symbols');
select isnt((select code from codes where name = 'bootstrap'), (select code from codes where name = 'expired'),
  'codes are random');
select is((select count(*)::int from public.invites where code_hash = convert_to((select code from codes where name='bootstrap'), 'UTF8')),
  0, 'plaintext codes are never stored');

select hasnt_function('public', 'is_member', 'internal helpers are not exposed over the API (public schema)');
select is(
  (select array_agg(p.proname::text order by p.proname) from pg_proc p
   join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f' and p.proname not in ('rls_auto_enable')),
  -- Deliberate allowlist: a new public RPC must be added here on purpose.
  array['activity', 'activity_by_day', 'claim_ai_meal', 'comments_for', 'copy_food_day', 'create_invite',
        'current_streak',
        'delete_account', 'exercise_progress', 'feed', 'finish_workout', 'follow_list', 'logged_exercises',
        'mark_activity_seen', 'member_profile', 'previous_sets', 'recent_foods', 'redeem_invite', 'save_routine', 'save_sets',
        'search_members', 'set_ai_meals', 'start_empty_workout', 'start_workout', 'take_rate_limit', 'unseen_activity_count'],
  'only the intended functions are callable via /rest/v1/rpc');

-- ---------------------------------------------------------------------------
-- Anonymous visitors
-- ---------------------------------------------------------------------------
set local role anon;
select throws_ok('select * from public.profiles', '42501', null, 'anon cannot read profiles');
select throws_ok('select * from public.invites', '42501', null, 'anon cannot read invites');
select throws_ok($$select public.redeem_invite('X', 'anon_user')$$, '42501', null, 'anon cannot redeem invites');
reset role;

-- ---------------------------------------------------------------------------
-- Alice: signed in with Google but not yet a member
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

select is(private.is_member(), false, 'signed-in non-member is not a member');
select throws_ok($$select public.create_invite()$$, '42501', null, 'non-members cannot create invites');
select throws_ok($$insert into public.profiles (id, username) values ('00000000-0000-0000-0000-00000000000a', 'alice')$$,
  '42501', null, 'profiles cannot be inserted directly (only via redeem_invite)');
select throws_ok($$select private.admin_create_invite()$$, '42501', null, 'users cannot mint bootstrap invites');
select throws_ok($$select public.redeem_invite('NOPE-NOPE-NOPE', 'alice')$$, 'P0001', 'invalid or expired invite',
  'wrong code is rejected');
select throws_ok(format($$select public.redeem_invite(%L, 'alice')$$, (select code from codes where name = 'expired')),
  'P0001', 'invalid or expired invite', 'expired code is rejected with the same message');
select throws_ok(format($$select public.redeem_invite(%L, 'Al')$$, (select code from codes where name = 'bootstrap')),
  '23514', null, 'invalid username is rejected');
select throws_ok(format($$select public.redeem_invite(%L, 'alice', null, 'Mars/Olympus')$$, (select code from codes where name = 'bootstrap')),
  '22023', null, 'invalid timezone is rejected');

-- Failed attempts above must not have burned the invite (atomic redemption).
select lives_ok(format($$select public.redeem_invite(lower(%L), ' Alice ', 'Alice', 'America/Toronto')$$,
  (select code from codes where name = 'bootstrap')), 'valid code redeems (case-insensitive), username normalised');
select is(private.is_member(), true, 'alice is now a member');
select is((select username from public.profiles where id = '00000000-0000-0000-0000-00000000000a'), 'alice',
  'username stored lowercase and trimmed');
select throws_ok(format($$select public.redeem_invite(%L, 'alice2')$$, (select code from codes where name = 'bootstrap')),
  'P0001', 'already a member', 'members cannot redeem again');

insert into codes select 'from_alice', public.create_invite();
select is((select count(*)::int from public.invites), 1, 'alice sees only the invite she created');
select throws_ok('select code_hash from public.invites', '42501', null, 'invite hashes are not readable');
reset role;

-- ---------------------------------------------------------------------------
-- Bob: redeems Alice's invite
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);

select throws_ok(format($$select public.redeem_invite(%L, 'alice')$$, (select code from codes where name = 'from_alice')),
  '23505', null, 'taken username is rejected');
select lives_ok(format($$select public.redeem_invite(%L, 'bob')$$, (select code from codes where name = 'from_alice')),
  'bob redeems alice''s invite after picking a free username');
select is((select count(*)::int from public.profiles), 1, 'bob can only read his own profile');
-- Data-modifying CTEs must be top-level, so the assertion goes in the outer SELECT.
with u as (
  update public.profiles set display_name = 'pwned'
  where id = '00000000-0000-0000-0000-00000000000a' returning 1
)
select is(count(*)::int, 0, 'bob cannot update alice''s profile') from u;
select throws_ok($$update public.profiles set id = '00000000-0000-0000-0000-00000000000c' where id = '00000000-0000-0000-0000-00000000000b'$$,
  '42501', null, 'bob cannot change his profile id');
reset role;

-- ---------------------------------------------------------------------------
-- Mallory: tries to reuse Alice's single-use invite
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select throws_ok(format($$select public.redeem_invite(%L, 'mallory')$$, (select code from codes where name = 'from_alice')),
  'P0001', 'invalid or expired invite', 'a used-up invite cannot be reused');
select is((select count(*)::int from public.invites), 0, 'mallory cannot see anyone''s invites');
reset role;

-- Bookkeeping as postgres.
select is((select invited_by from public.profiles where username = 'bob'),
  '00000000-0000-0000-0000-00000000000a'::uuid, 'bob is recorded as invited by alice');

select * from finish();
rollback;

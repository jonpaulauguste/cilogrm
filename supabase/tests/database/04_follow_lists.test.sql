-- Followers / following lists: only for yourself or members you follow (accepted).
begin;
create extension if not exists pgtap with schema extensions;

select plan(10);

-- alice <-> bob mutual; dave has a *pending* request to alice; carol unconnected;
-- mallory signed in but not a member.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@example.test'),
  ('00000000-0000-0000-0000-00000000000e', 'dave@example.test'),
  ('00000000-0000-0000-0000-00000000000d', 'mallory@example.test');
insert into public.profiles (id, username, display_name) values
  ('00000000-0000-0000-0000-00000000000a', 'alice', null),
  ('00000000-0000-0000-0000-00000000000b', 'bob', 'Bobby Tables'),
  ('00000000-0000-0000-0000-00000000000c', 'carol', null),
  ('00000000-0000-0000-0000-00000000000e', 'dave', null);
insert into public.follows (follower_id, followee_id, status, accepted_at) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', 'accepted', now()),
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a', 'accepted', now()),
  ('00000000-0000-0000-0000-00000000000e', '00000000-0000-0000-0000-00000000000a', 'pending', null);

-- Alice: her own lists
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select is((select array_agg(username)::text from public.follow_list('alice', 'followers')), '{bob}',
  'own followers list shows accepted followers only (not dave''s pending request)');
select is((select array_agg(username)::text from public.follow_list('alice', 'following')), '{bob}',
  'own following list');
select is((select row(follow_status, follows_me)::text from public.follow_list('alice', 'followers')),
  row('accepted', true)::text, 'rows carry the caller''s relationship to each person');
select is((select count(*)::int from public.follow_list('alice', 'followers', 'tables')), 1,
  'filter matches display names');
select is((select count(*)::int from public.follow_list('alice', 'followers', '%')), 0,
  'LIKE wildcards in the filter are escaped');
select is((select count(*)::int from public.follow_list('alice', 'nonsense')), 0, 'unknown list kind returns nothing');
reset role;

-- Bob follows alice, so he can see her lists (and finds himself marked 'self')
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select is((select follow_status from public.follow_list('alice', 'followers')), 'self',
  'a follower can view the list and sees themselves as self');
reset role;

-- Carol isn't connected; dave is only pending
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select is((select count(*)::int from public.follow_list('alice', 'followers')), 0,
  'unconnected members cannot see someone''s followers');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated"}', true);
select is((select count(*)::int from public.follow_list('alice', 'following')), 0,
  'a pending request does not unlock the lists');
reset role;

-- Mallory: not a member
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}', true);
select is((select count(*)::int from public.follow_list('alice', 'followers')), 0, 'non-members see nothing');
reset role;

select * from finish();
rollback;

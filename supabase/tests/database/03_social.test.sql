-- Follows, feed, likes, activity: who can see and do what.
begin;
create extension if not exists pgtap with schema extensions;

select plan(27);

-- Fixtures: alice (bootstrap member), bob (redeems alice's invite), carol
-- (member, not connected), mallory (signed in, not a member).
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@example.test'),
  ('00000000-0000-0000-0000-00000000000d', 'mallory@example.test');
insert into public.profiles (id, username) values
  ('00000000-0000-0000-0000-00000000000a', 'alice'),
  ('00000000-0000-0000-0000-00000000000c', 'carol');

create temp table ids (name text primary key, id uuid, code text);
grant select, insert on ids to authenticated;
insert into ids (name, id) select 'bench', id from public.exercises where name = 'Bench Press (Barbell)';
insert into ids (name, id) select 'pullup', id from public.exercises where name = 'Pull-up';

-- Alice: invite bob, and log a finished workout (80x5, 100x3 bench; 10 pull-ups).
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
insert into ids (name, code) values ('invite', public.create_invite());
insert into ids (name, id) select 'routine', public.save_routine('Push', jsonb_build_array(
  jsonb_build_object('exercise_id', (select id from ids where name = 'bench'), 'target_sets', 2, 'target_reps', 5),
  jsonb_build_object('exercise_id', (select id from ids where name = 'pullup'), 'target_sets', 1, 'target_reps', 10)));
insert into ids (name, id) select 'w1', public.start_workout((select id from ids where name = 'routine'));
update public.workout_sets set weight_kg = 80, reps = 5, completed_at = now()
  where workout_id = (select id from ids where name = 'w1') and exercise_position = 0 and set_number = 1;
update public.workout_sets set weight_kg = 100, reps = 3, completed_at = now()
  where workout_id = (select id from ids where name = 'w1') and exercise_position = 0 and set_number = 2;
update public.workout_sets set reps = 10, completed_at = now()
  where workout_id = (select id from ids where name = 'w1') and exercise_position = 1;
select public.finish_workout((select id from ids where name = 'w1'));
reset role;

-- ---------------------------------------------------------------------------
-- Bob joins via alice's invite → auto-connected both ways
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select public.redeem_invite((select code from ids where name = 'invite'), 'bob');
select is((select count(*)::int from public.follows where status = 'accepted'), 2,
  'redeeming an invite makes inviter and invitee mutual followers');
select is((select count(*)::int from public.feed()), 1, 'bob''s feed shows alice''s workout');
select is((select row(set_count, volume_kg::int)::text from public.feed()), row(3, 700)::text,
  'post summary: set count and volume (80x5 + 100x3)');
select is((select exercises -> 0 ->> 'best_weight_kg' from public.feed())::numeric, 100.00,
  'best set is the heaviest');
select is((select exercises -> 1 ->> 'best_reps' from public.feed())::int, 10,
  'bodyweight exercises report their best reps');
select is((select count(*)::int from public.workout_sets), 0,
  'followers still cannot read raw sets (summaries only)');
select is((select count(*)::int from public.workouts), 0, 'followers cannot read raw workouts');
select lives_ok(format($$insert into public.workout_likes (workout_id, user_id) values (%L, %L)$$,
  (select id from ids where name = 'w1'), '00000000-0000-0000-0000-00000000000b'), 'bob can like a post he can see');
select is((select like_count from public.feed()), 1, 'like count is reported');
select is((select liked_by_me from public.feed()), true, 'and that bob liked it');
reset role;

-- ---------------------------------------------------------------------------
-- Carol: a member with no connection
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select is((select count(*)::int from public.feed()), 0, 'unconnected members see no posts');
select is((select can_view from public.member_profile('alice')), false, 'and can''t view alice''s profile posts');
select throws_ok(format($$insert into public.workout_likes (workout_id, user_id) values (%L, %L)$$,
  (select id from ids where name = 'w1'), '00000000-0000-0000-0000-00000000000c'),
  '42501', null, 'carol cannot like a workout she can''t see');
select is((select follow_status from public.search_members('ali')), 'none', 'carol finds alice in search');
select is((select count(*)::int from public.search_members('%')), 0, 'LIKE wildcards in search are escaped');
select throws_ok($$insert into public.follows (follower_id, followee_id, status)
  values ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a', 'accepted')$$,
  '42501', null, 'carol cannot create an already-accepted follow');
select lives_ok($$insert into public.follows (follower_id, followee_id)
  values ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a')$$, 'carol requests to follow alice');
select is((select count(*)::int from public.feed()), 0, 'a pending request shows nothing');
with u as (update public.follows set status = 'accepted' where follower_id = '00000000-0000-0000-0000-00000000000c' returning 1)
select is(count(*)::int, 0, 'carol cannot approve her own request') from u;
reset role;

-- ---------------------------------------------------------------------------
-- Alice approves; carol can now see summaries
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select is((select count(*)::int from public.activity() where kind = 'follow_request'), 1, 'alice sees carol''s request');
select is((select count(*)::int from public.activity() where kind = 'like' and username = 'bob'), 1,
  'alice sees bob''s like');
update public.follows set status = 'accepted' where follower_id = '00000000-0000-0000-0000-00000000000c';
select isnt((select accepted_at from public.follows where follower_id = '00000000-0000-0000-0000-00000000000c'), null,
  'accepting stamps accepted_at server-side');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select is((select count(*)::int from public.feed()), 1, 'after approval carol sees alice''s post');
select is((select followers from public.member_profile('alice')), 2, 'alice now has two followers');
delete from public.follows where follower_id = '00000000-0000-0000-0000-00000000000c';
select is((select count(*)::int from public.feed()), 0, 'unfollowing removes the posts again');
reset role;

-- ---------------------------------------------------------------------------
-- Mallory: signed in, not a member
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}', true);
select is((select count(*)::int from public.search_members('a')), 0, 'non-members cannot search members');
select is((select count(*)::int from public.member_profile('alice')), 0, 'or view profiles');
reset role;

select * from finish();
rollback;

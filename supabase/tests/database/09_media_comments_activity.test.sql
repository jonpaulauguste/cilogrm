-- Images, comments and unseen activity: who can see and do what.
begin;
create extension if not exists pgtap with schema extensions;

select plan(31);

-- alice and bob follow each other; carol is an unconnected member; mallory
-- is signed in but not a member.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@example.test'),
  ('00000000-0000-0000-0000-00000000000d', 'mallory@example.test');
insert into public.profiles (id, username) values
  ('00000000-0000-0000-0000-00000000000a', 'alice'),
  ('00000000-0000-0000-0000-00000000000b', 'bob'),
  ('00000000-0000-0000-0000-00000000000c', 'carol');
insert into public.follows (follower_id, followee_id, status, accepted_at) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', 'accepted', now() - interval '1 day'),
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a', 'accepted', now() - interval '1 day');
insert into public.workouts (id, user_id, name, started_at, ended_at) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000000a', 'Push', now() - interval '2 hours', now() - interval '1 hour');
-- Everyone last looked at Activity an hour ago.
update public.profiles set activity_seen_at = now() - interval '1 hour';

select is((select public from storage.buckets where id = 'avatars'), false, 'the avatars bucket is private');
select is((select public from storage.buckets where id = 'workout-photos'), false, 'the workout photos bucket is private');
select is((select allowed_mime_types from storage.buckets where id = 'workout-photos'), array['image/jpeg'],
  'only JPEG is accepted');

-- ---------------------------------------------------------------------------
-- Alice: uploads into her own folder only
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

select lives_ok($$insert into storage.objects (bucket_id, name) values
  ('avatars', '00000000-0000-0000-0000-00000000000a/11111111-1111-4111-8111-111111111111.jpg')$$,
  'alice can upload an avatar to her folder');
select lives_ok($$insert into storage.objects (bucket_id, name) values
  ('workout-photos', '00000000-0000-0000-0000-00000000000a/22222222-2222-4222-8222-222222222222.jpg')$$,
  'and a workout photo');
select throws_ok($$insert into storage.objects (bucket_id, name) values
  ('avatars', '00000000-0000-0000-0000-00000000000b/11111111-1111-4111-8111-111111111112.jpg')$$,
  '42501', null, 'but not into bob''s folder');
select throws_ok($$insert into storage.objects (bucket_id, name) values
  ('avatars', '00000000-0000-0000-0000-00000000000a/evil.html')$$,
  '42501', null, 'and not with an arbitrary file name');

select lives_ok($$update public.profiles set avatar_path =
  '00000000-0000-0000-0000-00000000000a/11111111-1111-4111-8111-111111111111.jpg'$$, 'alice sets her avatar');
select throws_ok($$update public.profiles set avatar_path =
  '00000000-0000-0000-0000-00000000000b/11111111-1111-4111-8111-111111111111.jpg'$$,
  '23514', null, 'an avatar path must be in your own folder');
select lives_ok($$update public.workouts set photo_path =
  '00000000-0000-0000-0000-00000000000a/22222222-2222-4222-8222-222222222222.jpg'$$, 'alice attaches the photo to her post');
select throws_ok($$update public.workouts set photo_path =
  '00000000-0000-0000-0000-00000000000b/22222222-2222-4222-8222-222222222222.jpg'$$,
  '23514', null, 'a post photo path must be in your own folder');
select throws_ok($$update public.profiles set activity_seen_at = now() + interval '10 years'$$, '42501', null,
  'activity_seen_at cannot be written directly');
reset role;

-- ---------------------------------------------------------------------------
-- Bob: an approved follower
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);

select is((select count(*)::int from storage.objects where bucket_id = 'workout-photos'), 1,
  'a follower can see alice''s workout photo');
select is((select photo_path is not null and avatar_path is not null from public.feed()), true,
  'the feed carries the photo and the author''s avatar');
select is((select avatar_path is not null from public.member_profile('alice')), true, 'so does her profile');
-- Supabase blocks direct deletes from storage tables (even in tests), so the
-- delete rule is checked by its definition: own folder only.
select matches(
  (select qual from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'images: delete your own'),
  'foldername.*auth\.uid', 'images can only be deleted from your own folder');

select lives_ok($$insert into public.workout_comments (workout_id, body)
  values ('00000000-0000-0000-0000-0000000000f1', 'Strong session')$$, 'bob comments on a post he can see');
select throws_ok($$insert into public.workout_comments (workout_id, user_id, body)
  values ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000000a', 'I am great')$$,
  '42501', null, 'but cannot comment as someone else');
select throws_ok($$insert into public.workout_comments (workout_id, body)
  values ('00000000-0000-0000-0000-0000000000f1', '   ')$$, '23514', null, 'empty comments are rejected');
select is((select row(username, can_delete)::text from public.comments_for('00000000-0000-0000-0000-0000000000f1')),
  row('bob', true)::text, 'comments come back with their author, and bob may delete his own');
select is((select comment_count from public.feed()), 1, 'the feed reports the comment count');
reset role;

-- ---------------------------------------------------------------------------
-- Carol: a member with no connection to alice
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select is((select count(*)::int from storage.objects where bucket_id = 'workout-photos'), 0,
  'a non-follower cannot see alice''s workout photo');
select is((select count(*)::int from storage.objects where bucket_id = 'avatars'), 1,
  'but any member can see avatars');
select throws_ok($$insert into public.workout_comments (workout_id, body)
  values ('00000000-0000-0000-0000-0000000000f1', 'hello')$$, '42501', null,
  'cannot comment on a post she can''t see');
select is((select count(*)::int from public.comments_for('00000000-0000-0000-0000-0000000000f1')), 0,
  'or read its comments');
select is((select count(*)::int from public.workout_comments), 0, 'through the function or the table');
reset role;

-- ---------------------------------------------------------------------------
-- Alice: unseen activity, and moderating her own post
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select is(public.unseen_activity_count(), 1, 'bob''s comment is unseen (his day-old follow is not)');
select is((select detail from public.activity() where kind = 'comment'), 'Strong session',
  'activity includes the comment');
select public.mark_activity_seen();
select is(public.unseen_activity_count(), 0, 'opening Activity clears the count');
with d as (delete from public.workout_comments returning 1)
select is(count(*)::int, 1, 'alice can delete a comment on her own post') from d;
reset role;

-- ---------------------------------------------------------------------------
-- Mallory: signed in, not a member
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}', true);
select is((select count(*)::int from storage.objects), 0, 'non-members see no images at all');
reset role;

select * from finish();
rollback;

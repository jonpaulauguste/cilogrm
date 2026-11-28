-- Benchmark data: 50 members, two years of training, a dense follow graph.
--
-- Local only (`pnpm bench`). Deterministic (setseed), so before/after runs
-- measure the same rows. About 18k workouts, 300k sets and 50k likes:
-- several years of a friend group's use, which is where the per-request
-- history scans start to show.
--
-- Triggers are bypassed (session_replication_role = replica) because the
-- quotas and rate limits would, correctly, refuse a bulk insert. Anything a
-- trigger would have derived is rebuilt explicitly at the end.

begin;
set local session_replication_role = replica;
select setseed(0.42);

delete from auth.users where email like 'bench\_%@example.test';

-- The fields Auth looks users up by, so the benchmark members can also sign in
-- locally (an admin magic link) to try the app with a lot of data.
-- (Auth reads its token columns as strings, so they must be '' rather than null.)
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_app_meta_data,
                        created_at, updated_at, confirmation_token, recovery_token, email_change,
                        email_change_token_new, email_change_token_current, phone_change,
                        phone_change_token, reauthentication_token)
select ('00000000-0000-4000-8000-' || lpad(to_hex(i), 12, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       format('bench_%s@example.test', lpad(i::text, 2, '0')), now(),
       '{"provider": "email", "providers": ["email"]}', now(), now(), '', '', '', '', '', '', '', ''
from generate_series(0, 49) i;

insert into public.profiles (id, username, timezone)
select u.id, split_part(u.email, '@', 1), 'UTC'
from auth.users u where u.email like 'bench\_%@example.test';

-- Everyone follows the next 20 members (accepted): a 20-person feed each.
insert into public.follows (follower_id, followee_id, status)
select ('00000000-0000-4000-8000-' || lpad(to_hex(i), 12, '0'))::uuid,
       ('00000000-0000-4000-8000-' || lpad(to_hex((i + k) % 50), 12, '0'))::uuid,
       'accepted'
from generate_series(0, 49) i, generate_series(1, 20) k;

-- Training days: each member trains on about half of the last 730 days.
create temp table bench_workouts on commit drop as
select gen_random_uuid() as id, p.id as user_id,
       (current_date - d) + time '18:00' + make_interval(mins => (random() * 120)::int) as started_at
from public.profiles p, generate_series(1, 730) d
where p.username like 'bench\_%' and random() < 0.5;

insert into public.workouts (id, user_id, name, started_at, ended_at)
select id, user_id, (array['Push', 'Pull', 'Legs'])[1 + (extract(doy from started_at)::int % 3)],
       started_at, started_at + interval '65 minutes'
from bench_workouts;

-- Five exercises per workout, 3 or 4 working sets each, with slow progress
-- over the two years so PRs are realistic (rare, not every session).
with catalog as (
  select id, row_number() over (order by name) as n from public.exercises where owner_id is null
),
picked as (
  select w.id as workout_id, w.user_id, w.started_at, pos,
         (select c.id from catalog c where c.n = 1 + ((abs(hashtext(w.user_id::text)) + pos * 7) % (select count(*) from catalog))) as exercise_id
  from bench_workouts w, generate_series(0, 4) pos
)
insert into public.workout_sets (workout_id, user_id, exercise_id, exercise_position, set_number, weight_kg, reps, completed_at)
select p.workout_id, p.user_id, p.exercise_id, p.pos, n,
       round((40 + (730 - (current_date - p.started_at::date)) * 0.05 + random() * 10)::numeric / 2.5) * 2.5,
       5 + (random() * 5)::int,
       p.started_at + make_interval(mins => p.pos * 10 + n * 2)
from picked p, generate_series(1, 3 + (random() < 0.5)::int) n;

-- Likes: about three per workout, from the author's followers.
insert into public.workout_likes (workout_id, user_id, created_at)
select w.id, f.follower_id, w.started_at + interval '65 minutes' + make_interval(mins => (random() * 600)::int)
from bench_workouts w
join public.follows f on f.followee_id = w.user_id
where random() < 0.15
on conflict do nothing;

commit;

-- Rebuild what triggers derive (no-op until the stats table exists).
do $$
begin
  if to_regprocedure('private.backfill_workout_stats()') is not null then
    perform private.backfill_workout_stats();
  end if;
end;
$$;

analyze public.workouts, public.workout_sets, public.workout_likes, public.follows, public.profiles;

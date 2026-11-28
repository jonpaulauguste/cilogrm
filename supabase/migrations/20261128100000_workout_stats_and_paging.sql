-- Precomputed per-exercise workout stats, PR flags stored instead of
-- recomputed, indexes for the hot paths, and cursor paging for the feed and
-- Activity. See docs/adr/0009-precomputed-workout-stats.md for the numbers.

-- ---------------------------------------------------------------------------
-- Indexes that match how the app reads
-- ---------------------------------------------------------------------------

-- Feed and profile posts: a member's finished workouts, newest first.
create index workouts_user_ended_idx on public.workouts (user_id, ended_at desc, id desc)
  where ended_at is not null;

-- Heatmap, today's sets and the streak: a member's completed sets by time.
create index workout_sets_user_completed_idx on public.workout_sets (user_id, completed_at)
  where completed_at is not null;

-- ---------------------------------------------------------------------------
-- workout_exercise_stats: one row per exercise in a finished workout
-- ---------------------------------------------------------------------------
--
-- The feed used to work out "is this a PR?" on every read by scanning the
-- author's whole history for each exercise in each post. Now that answer,
-- and the per-exercise summary the feed and Progress show, is computed when
-- a workout finishes (or a finished workout's sets change) and read back.
--
-- Written only by the SECURITY DEFINER functions below, through triggers, so
-- it can't drift from workout_sets and members can't write it directly.

create table public.workout_exercise_stats (
  workout_id uuid not null references public.workouts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete cascade,
  exercise_position smallint not null,
  -- Copied from the workout so PR ordering needs no join.
  ended_at timestamptz not null,
  sets integer not null,
  -- Best set: heaviest, then most reps (bodyweight sets have null weight).
  best_weight_kg numeric(6, 2),
  best_reps smallint,
  max_reps smallint,
  -- Epley, from sets of 1 to 12 reps with a weight; null otherwise.
  est_1rm_kg numeric(7, 2),
  volume_kg numeric(12, 2) not null,
  -- Beat everything this member had logged for the exercise before.
  is_pr boolean not null default false,
  primary key (workout_id, exercise_position)
);

create index workout_exercise_stats_history_idx
  on public.workout_exercise_stats (user_id, exercise_id, ended_at);

alter table public.workout_exercise_stats enable row level security;
revoke all on public.workout_exercise_stats from anon, authenticated;
grant select on public.workout_exercise_stats to authenticated;

-- Your own rows only. Other members' summaries reach you through feed(),
-- which applies the follow rules (docs/adr/0003-social-visibility.md).
create policy "workout_exercise_stats: members read their own"
  on public.workout_exercise_stats for select to authenticated
  using (user_id = (select auth.uid()));

-- PR flags for one member's exercises, from scratch. A workout is a PR for an
-- exercise when there was earlier history and its best beats all of it:
-- heavier for weighted sets, more reps for bodyweight. "Earlier" is strictly
-- earlier (EXCLUDE GROUP), so an exercise done twice in one session doesn't
-- count as its own history.
create function private.refresh_prs(p_user uuid, p_exercises uuid[])
returns void
language sql
security definer
set search_path = ''
as $$
  update public.workout_exercise_stats t
  set is_pr = x.is_pr
  from (
    select workout_id, exercise_position,
           coalesce(prior_n > 0 and case
             when coalesce(best_weight_kg, 0) > 0 then best_weight_kg > coalesce(prior_weight, 0)
             else coalesce(max_reps, 0) > coalesce(prior_reps, 0)
           end, false) as is_pr
    from (
      select s.*,
             count(*) over w as prior_n,
             max(s.best_weight_kg) over w as prior_weight,
             max(s.max_reps) over w as prior_reps
      from public.workout_exercise_stats s
      where s.user_id = p_user and s.exercise_id = any (p_exercises)
      window w as (partition by s.exercise_id order by s.ended_at
                   range between unbounded preceding and current row exclude group)
    ) h
  ) x
  where t.workout_id = x.workout_id
    and t.exercise_position = x.exercise_position
    and t.is_pr is distinct from x.is_pr;
$$;

-- Recompute one workout's rows (or remove them if it isn't finished), then
-- the PR flags of every exercise it touched, before and after.
create function private.refresh_workout_stats(p_workout uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
  v_exercises uuid[];
begin
  select array_agg(distinct exercise_id), max(user_id::text)::uuid
  into v_exercises, v_user
  from public.workout_exercise_stats where workout_id = p_workout;

  delete from public.workout_exercise_stats where workout_id = p_workout;

  insert into public.workout_exercise_stats (
    workout_id, user_id, exercise_id, exercise_position, ended_at,
    sets, best_weight_kg, best_reps, max_reps, est_1rm_kg, volume_kg
  )
  select w.id, w.user_id, s.exercise_id, s.exercise_position, w.ended_at,
         count(*)::int,
         (array_agg(s.weight_kg order by s.weight_kg desc nulls last, s.reps desc nulls last))[1],
         (array_agg(s.reps order by s.weight_kg desc nulls last, s.reps desc nulls last))[1],
         max(s.reps),
         round(max(case
           when s.weight_kg is null or s.weight_kg = 0 or s.reps is null or s.reps < 1 or s.reps > 12 then null
           when s.reps = 1 then s.weight_kg
           else s.weight_kg * (1 + s.reps / 30.0)
         end), 2),
         coalesce(sum(s.weight_kg * s.reps), 0)
  from public.workouts w
  join public.workout_sets s on s.workout_id = w.id
  where w.id = p_workout
    and w.ended_at is not null
    and s.completed_at is not null
  group by w.id, w.user_id, w.ended_at, s.exercise_id, s.exercise_position;

  select coalesce(v_user, (select user_id from public.workouts where id = p_workout)) into v_user;
  select array(
    select unnest(coalesce(v_exercises, '{}'))
    union
    select exercise_id from public.workout_exercise_stats where workout_id = p_workout
  ) into v_exercises;

  if v_user is not null and cardinality(v_exercises) > 0 then
    perform private.refresh_prs(v_user, v_exercises);
  end if;
end;
$$;

-- Every finished workout, for this migration and for bulk loads that bypass
-- triggers (scripts/bench/seed.sql).
create function private.backfill_workout_stats()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
begin
  truncate public.workout_exercise_stats;

  insert into public.workout_exercise_stats (
    workout_id, user_id, exercise_id, exercise_position, ended_at,
    sets, best_weight_kg, best_reps, max_reps, est_1rm_kg, volume_kg
  )
  select w.id, w.user_id, s.exercise_id, s.exercise_position, w.ended_at,
         count(*)::int,
         (array_agg(s.weight_kg order by s.weight_kg desc nulls last, s.reps desc nulls last))[1],
         (array_agg(s.reps order by s.weight_kg desc nulls last, s.reps desc nulls last))[1],
         max(s.reps),
         round(max(case
           when s.weight_kg is null or s.weight_kg = 0 or s.reps is null or s.reps < 1 or s.reps > 12 then null
           when s.reps = 1 then s.weight_kg
           else s.weight_kg * (1 + s.reps / 30.0)
         end), 2),
         coalesce(sum(s.weight_kg * s.reps), 0)
  from public.workouts w
  join public.workout_sets s on s.workout_id = w.id
  where w.ended_at is not null and s.completed_at is not null
  group by w.id, w.user_id, w.ended_at, s.exercise_id, s.exercise_position;

  for r in select user_id, array_agg(distinct exercise_id) as exercises
           from public.workout_exercise_stats group by user_id loop
    perform private.refresh_prs(r.user_id, r.exercises);
  end loop;
end;
$$;

revoke all on function private.refresh_prs(uuid, uuid[]) from public, anon, authenticated;
revoke all on function private.refresh_workout_stats(uuid) from public, anon, authenticated;
revoke all on function private.backfill_workout_stats() from public, anon, authenticated;

-- Keep the stats in step with their sources -----------------------------------

-- A workout that is finished (or inserted already finished), or whose finish
-- time changes.
create function private.workouts_refresh_stats()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.ended_at is distinct from (case when tg_op = 'UPDATE' then old.ended_at end) then
    perform private.refresh_workout_stats(new.id);
  end if;
  return null;
end;
$$;

create trigger workouts_refresh_stats
  after insert or update of ended_at on public.workouts
  for each row execute function private.workouts_refresh_stats();

-- Deleted finished workouts: their rows cascade away, and later workouts may
-- have become PRs. Once per statement and member, so deleting many workouts
-- (account deletion) doesn't recompute once per row.
create function private.workouts_deleted_refresh_prs()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
begin
  for r in select distinct d.user_id from deleted d where d.ended_at is not null loop
    perform private.refresh_prs(r.user_id, array(
      select distinct exercise_id from public.workout_exercise_stats where user_id = r.user_id
    ));
  end loop;
  return null;
end;
$$;

create trigger workouts_deleted_refresh_prs
  after delete on public.workouts
  referencing old table as deleted
  for each statement execute function private.workouts_deleted_refresh_prs();

-- Sets added, edited or removed after a workout finished. Sets of a workout
-- still in progress are ignored: finishing computes everything once.
create function private.workout_sets_refresh_stats()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_workout uuid := coalesce(new.workout_id, old.workout_id);
begin
  if exists (select 1 from public.workouts where id = v_workout and ended_at is not null) then
    perform private.refresh_workout_stats(v_workout);
  end if;
  return null;
end;
$$;

create trigger workout_sets_refresh_stats
  after insert or update or delete on public.workout_sets
  for each row execute function private.workout_sets_refresh_stats();

revoke all on function private.workouts_refresh_stats() from public, anon, authenticated;
revoke all on function private.workouts_deleted_refresh_prs() from public, anon, authenticated;
revoke all on function private.workout_sets_refresh_stats() from public, anon, authenticated;

select private.backfill_workout_stats();

-- ---------------------------------------------------------------------------
-- Reads rewritten on top of the stats
-- ---------------------------------------------------------------------------

-- Feed, with a (ended_at, id) cursor for "load more". Same columns as before.
drop function public.feed(uuid, timestamptz, integer);
create function public.feed(
  p_author uuid default null,
  p_before timestamptz default null,
  p_before_id uuid default null,
  p_limit integer default 20
)
returns table (
  workout_id uuid, author_id uuid, username text, display_name text, name text,
  started_at timestamptz, ended_at timestamptz, set_count integer, volume_kg numeric,
  like_count integer, liked_by_me boolean, exercises jsonb,
  avatar_path text, photo_path text, comment_count integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select (select auth.uid()) as uid where private.is_member()),
  visible as (
    select uid as user_id from me
    union
    select f.followee_id from public.follows f, me
    where f.follower_id = me.uid and f.status = 'accepted'
  ),
  posts as (
    select w.id, w.user_id, w.name, w.started_at, w.ended_at, w.photo_path
    from public.workouts w
    where w.ended_at is not null
      and w.user_id in (select user_id from visible)
      and (p_author is null or w.user_id = p_author)
      and (p_before is null
           or w.ended_at < p_before
           or (p_before_id is not null and w.ended_at = p_before and w.id < p_before_id))
    order by w.ended_at desc, w.id desc
    limit least(greatest(coalesce(p_limit, 20), 1), 50)
  )
  select
    p.id, p.user_id, pr.username, pr.display_name, p.name, p.started_at, p.ended_at,
    coalesce(st.set_count, 0), coalesce(st.volume_kg, 0),
    (select count(*)::int from public.workout_likes l where l.workout_id = p.id),
    exists (select 1 from public.workout_likes l, me where l.workout_id = p.id and l.user_id = me.uid),
    coalesce(st.exercises, '[]'::jsonb),
    pr.avatar_path,
    p.photo_path,
    (select count(*)::int from public.workout_comments c where c.workout_id = p.id)
  from posts p
  join public.profiles pr on pr.id = p.user_id
  left join lateral (
    select sum(s.sets)::int as set_count,
           sum(s.volume_kg) as volume_kg,
           jsonb_agg(jsonb_build_object(
             'name', e.name,
             'sets', s.sets,
             'best_weight_kg', s.best_weight_kg,
             'best_reps', s.best_reps,
             'pr', s.is_pr
           ) order by s.exercise_position) as exercises
    from public.workout_exercise_stats s
    join public.exercises e on e.id = s.exercise_id
    where s.workout_id = p.id
  ) st on true
  order by p.ended_at desc, p.id desc;
$$;
revoke all on function public.feed(uuid, timestamptz, uuid, integer) from public, anon;
grant execute on function public.feed(uuid, timestamptz, uuid, integer) to authenticated;

-- Progress: one row per finished workout containing the exercise.
create or replace function public.exercise_progress(p_exercise_id uuid)
returns table (
  workout_id uuid,
  day date,
  sets integer,
  best_weight_kg numeric,
  best_reps integer,
  max_reps integer,
  est_1rm_kg numeric,
  volume_kg numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    s.workout_id,
    (s.ended_at at time zone p.timezone)::date,
    sum(s.sets)::int,
    (array_agg(s.best_weight_kg order by s.best_weight_kg desc nulls last, s.best_reps desc nulls last))[1],
    (array_agg(s.best_reps order by s.best_weight_kg desc nulls last, s.best_reps desc nulls last))[1]::int,
    max(s.max_reps)::int,
    max(s.est_1rm_kg),
    sum(s.volume_kg)
  from public.workout_exercise_stats s
  join public.profiles p on p.id = s.user_id
  where s.exercise_id = p_exercise_id
    and s.user_id = (select auth.uid())
  group by s.workout_id, s.ended_at, p.timezone
  order by s.ended_at;
$$;

create or replace function public.logged_exercises()
returns table (
  exercise_id uuid,
  name text,
  kind public.exercise_kind,
  workouts integer,
  last_at timestamptz,
  best_weight_kg numeric,
  max_reps integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select e.id, e.name, e.kind,
         count(distinct s.workout_id)::int,
         max(s.ended_at),
         max(s.best_weight_kg),
         max(s.max_reps)::int
  from public.workout_exercise_stats s
  join public.exercises e on e.id = s.exercise_id
  where s.user_id = (select auth.uid())
  group by e.id, e.name, e.kind
  order by max(s.ended_at) desc;
$$;

-- Sets per local day. Filters on a completed_at range (the member's local
-- midnights) so it can use workout_sets_user_completed_idx; the old version
-- converted every row's timestamp before comparing.
create or replace function public.activity_by_day(p_from date, p_to date)
returns table (day date, sets integer)
language sql
stable
security invoker
set search_path = ''
as $$
  with me as (
    select p.id, p.timezone from public.profiles p where p.id = (select auth.uid())
  )
  select (s.completed_at at time zone me.timezone)::date as day, count(*)::integer as sets
  from public.workout_sets s, me
  where s.user_id = me.id
    and s.completed_at >= (p_from::timestamp at time zone me.timezone)
    and s.completed_at < ((p_to + 1)::timestamp at time zone me.timezone)
  group by 1
  order by 1;
$$;

-- Activity, with a cursor: pass the oldest event you have (its `at`, and its
-- key: kind:actor_id:workout_id) to get older ones. The key breaks ties, since
-- events from different tables can share a timestamp. Follow requests are
-- pinned to the first page.
drop function public.activity();
create function public.activity(p_before timestamptz default null, p_before_key text default null)
returns table (kind text, actor_id uuid, username text, display_name text,
               workout_id uuid, workout_name text, at timestamptz,
               avatar_path text, detail text)
language sql
stable
security definer
set search_path = ''
as $$
  (
    select 'follow_request'::text, f.follower_id, p.username, p.display_name,
           null::uuid, null::text, f.created_at, p.avatar_path, null::text
    from public.follows f join public.profiles p on p.id = f.follower_id
    where private.is_member() and p_before is null
      and f.followee_id = (select auth.uid()) and f.status = 'pending'
    order by f.created_at desc
    limit 100
  )
  union all
  (
    select * from (
      select 'follow'::text, f.follower_id, p.username, p.display_name,
             null::uuid, null::text, f.accepted_at, p.avatar_path, null::text
      from public.follows f join public.profiles p on p.id = f.follower_id
      where f.followee_id = (select auth.uid()) and f.status = 'accepted' and f.accepted_at is not null
      union all
      select 'like', l.user_id, p.username, p.display_name, w.id, w.name, l.created_at, p.avatar_path, null
      from public.workout_likes l
      join public.workouts w on w.id = l.workout_id
      join public.profiles p on p.id = l.user_id
      where w.user_id = (select auth.uid()) and l.user_id <> (select auth.uid())
      union all
      select 'comment', c.user_id, p.username, p.display_name, w.id, w.name, c.created_at, p.avatar_path,
             left(c.body, 80)
      from public.workout_comments c
      join public.workouts w on w.id = c.workout_id
      join public.profiles p on p.id = c.user_id
      where w.user_id = (select auth.uid()) and c.user_id <> (select auth.uid())
    ) events (kind, actor_id, username, display_name, workout_id, workout_name, at, avatar_path, detail)
    where private.is_member()
      and (p_before is null
           or at < p_before
           or (at = p_before and p_before_key is not null
               and kind || ':' || actor_id || ':' || coalesce(workout_id::text, '') < p_before_key))
    order by at desc, kind || ':' || actor_id || ':' || coalesce(workout_id::text, '') desc
    limit 50
  );
$$;
revoke all on function public.activity(timestamptz, text) from public, anon;
grant execute on function public.activity(timestamptz, text) to authenticated;

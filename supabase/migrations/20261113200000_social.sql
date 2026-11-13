-- Phase 3: follows (approve-to-follow), workout posts in a feed, likes, activity.
--
-- Privacy model (docs/adr/0003-social-visibility.md):
--   * Workouts/sets keep their owner-only RLS. Followers NEVER get table access
--     to another member's raw logs.
--   * Followers see *summaries* only, through SECURITY DEFINER functions
--     (feed, member_profile) that return aggregates: duration, volume, set
--     count and each exercise's best set.
--   * Following requires the followee's approval (Instagram "private account").
--     Members are auto-connected with whoever invited them.

create type public.follow_status as enum ('pending', 'accepted');

-- ---------------------------------------------------------------------------
-- Follows
-- ---------------------------------------------------------------------------
create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  status public.follow_status not null default 'pending',
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (follower_id, followee_id),
  constraint follows_not_self check (follower_id <> followee_id)
);
create index follows_followee_idx on public.follows (followee_id, status);

-- accepted_at is server-owned: set when a request is accepted, never by clients.
create function private.follows_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'accepted' and old.status <> 'accepted' then
    new.accepted_at := now();
  end if;
  return new;
end;
$$;
create trigger follows_before_update
  before update on public.follows
  for each row execute function private.follows_before_update();

alter table public.follows enable row level security;
revoke all on public.follows from anon, authenticated;
grant select on public.follows to authenticated;
-- Requests are created as 'pending' (the column default): status isn't insertable.
grant insert (follower_id, followee_id) on public.follows to authenticated;
grant update (status) on public.follows to authenticated;
grant delete on public.follows to authenticated;

create policy "follows: see your own edges"
  on public.follows for select to authenticated
  using ((select private.is_member()) and (follower_id = (select auth.uid()) or followee_id = (select auth.uid())));

create policy "follows: request to follow someone"
  on public.follows for insert to authenticated
  with check ((select private.is_member()) and follower_id = (select auth.uid()) and status = 'pending');

-- Only the person being followed can accept, and only into 'accepted'.
create policy "follows: accept requests to you"
  on public.follows for update to authenticated
  using (followee_id = (select auth.uid()))
  with check (followee_id = (select auth.uid()) and status = 'accepted');

-- Either side can end it: unfollow, cancel a request, decline, or remove a follower.
create policy "follows: either side can remove"
  on public.follows for delete to authenticated
  using (follower_id = (select auth.uid()) or followee_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Visibility helper: may the caller see this (finished) workout's summary?
-- ---------------------------------------------------------------------------
create function private.can_view_workout(p_workout_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workouts w
    where w.id = p_workout_id
      and w.ended_at is not null
      and private.is_member()
      and (
        w.user_id = (select auth.uid())
        or exists (
          select 1 from public.follows f
          where f.follower_id = (select auth.uid()) and f.followee_id = w.user_id and f.status = 'accepted'
        )
      )
  );
$$;
revoke all on function private.can_view_workout(uuid) from public, anon;
grant execute on function private.can_view_workout(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Likes
-- ---------------------------------------------------------------------------
create table public.workout_likes (
  workout_id uuid not null references public.workouts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (workout_id, user_id)
);
create index workout_likes_user_idx on public.workout_likes (user_id);

alter table public.workout_likes enable row level security;
revoke all on public.workout_likes from anon, authenticated;
grant select, delete on public.workout_likes to authenticated;
grant insert (workout_id, user_id) on public.workout_likes to authenticated;

-- You see your own likes, and likes on your own workouts (for Activity).
create policy "likes: yours and those on your workouts"
  on public.workout_likes for select to authenticated
  using (
    (select private.is_member()) and (
      user_id = (select auth.uid())
      or exists (select 1 from public.workouts w where w.id = workout_id and w.user_id = (select auth.uid()))
    )
  );

-- You can only like what you're allowed to see.
create policy "likes: like visible workouts"
  on public.workout_likes for insert to authenticated
  with check (user_id = (select auth.uid()) and private.can_view_workout(workout_id));

create policy "likes: unlike your own"
  on public.workout_likes for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Read functions (SECURITY DEFINER: they read other members' rows, so each one
-- checks membership and returns only summary columns).
-- ---------------------------------------------------------------------------

-- Find members to follow, by username or name.
create function public.search_members(p_query text)
returns table (id uuid, username text, display_name text, follow_status text, follows_me boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.username, p.display_name,
         coalesce(mine.status::text, 'none'),
         coalesce(theirs.status = 'accepted', false)
  from public.profiles p
  left join public.follows mine on mine.follower_id = (select auth.uid()) and mine.followee_id = p.id
  left join public.follows theirs on theirs.follower_id = p.id and theirs.followee_id = (select auth.uid())
  where private.is_member()
    and p.id <> (select auth.uid())
    and char_length(trim(p_query)) between 1 and 30
    and (
      p.username ilike '%' || replace(replace(replace(trim(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%'
      or p.display_name ilike '%' || replace(replace(replace(trim(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%'
    )
  order by (p.username = lower(trim(p_query))) desc, p.username
  limit 20;
$$;

-- Header data for a member's profile page.
create function public.member_profile(p_username text)
returns table (
  id uuid, username text, display_name text,
  followers integer, following integer, workouts integer,
  follow_status text, follows_me boolean, can_view boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.username, p.display_name,
         (select count(*)::int from public.follows f where f.followee_id = p.id and f.status = 'accepted'),
         (select count(*)::int from public.follows f where f.follower_id = p.id and f.status = 'accepted'),
         (select count(*)::int from public.workouts w where w.user_id = p.id and w.ended_at is not null),
         case when p.id = (select auth.uid()) then 'self' else coalesce(mine.status::text, 'none') end,
         coalesce(theirs.status = 'accepted', false),
         p.id = (select auth.uid()) or coalesce(mine.status = 'accepted', false)
  from public.profiles p
  left join public.follows mine on mine.follower_id = (select auth.uid()) and mine.followee_id = p.id
  left join public.follows theirs on theirs.follower_id = p.id and theirs.followee_id = (select auth.uid())
  where private.is_member() and p.username = lower(trim(p_username));
$$;

-- Workout posts: yours and those of people you follow (accepted), newest first.
-- Summaries only. Keyset pagination with p_before (ended_at of the last post).
create function public.feed(p_author uuid default null, p_before timestamptz default null, p_limit integer default 20)
returns table (
  workout_id uuid, author_id uuid, username text, display_name text, name text,
  started_at timestamptz, ended_at timestamptz, set_count integer, volume_kg numeric,
  like_count integer, liked_by_me boolean, exercises jsonb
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
    select w.id, w.user_id, w.name, w.started_at, w.ended_at
    from public.workouts w
    where w.ended_at is not null
      and w.user_id in (select user_id from visible)
      and (p_author is null or w.user_id = p_author)
      and (p_before is null or w.ended_at < p_before)
    order by w.ended_at desc
    limit least(greatest(coalesce(p_limit, 20), 1), 50)
  )
  select
    p.id, p.user_id, pr.username, pr.display_name, p.name, p.started_at, p.ended_at,
    (select count(*)::int from public.workout_sets s where s.workout_id = p.id),
    (select coalesce(sum(s.weight_kg * s.reps), 0) from public.workout_sets s where s.workout_id = p.id),
    (select count(*)::int from public.workout_likes l where l.workout_id = p.id),
    exists (select 1 from public.workout_likes l, me where l.workout_id = p.id and l.user_id = me.uid),
    (
      select coalesce(jsonb_agg(x.summary order by x.position), '[]'::jsonb)
      from (
        select s.exercise_position as position,
               jsonb_build_object(
                 'name', e.name,
                 'sets', count(*),
                 -- Best set: heaviest, then most reps (bodyweight sets have null weight).
                 'best_weight_kg', (array_agg(s.weight_kg order by s.weight_kg desc nulls last, s.reps desc nulls last))[1],
                 'best_reps', (array_agg(s.reps order by s.weight_kg desc nulls last, s.reps desc nulls last))[1]
               ) as summary
        from public.workout_sets s
        join public.exercises e on e.id = s.exercise_id
        where s.workout_id = p.id
        group by s.exercise_position, e.name
      ) x
    )
  from posts p
  join public.profiles pr on pr.id = p.user_id
  order by p.ended_at desc;
$$;

-- The Activity tab: follow requests, new followers, and likes on your workouts.
create function public.activity()
returns table (kind text, actor_id uuid, username text, display_name text,
               workout_id uuid, workout_name text, at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select * from (
    select 'follow_request'::text, f.follower_id, p.username, p.display_name, null::uuid, null::text, f.created_at
    from public.follows f join public.profiles p on p.id = f.follower_id
    where f.followee_id = (select auth.uid()) and f.status = 'pending'
    union all
    select 'follow', f.follower_id, p.username, p.display_name, null, null, f.accepted_at
    from public.follows f join public.profiles p on p.id = f.follower_id
    where f.followee_id = (select auth.uid()) and f.status = 'accepted' and f.accepted_at is not null
    union all
    select 'like', l.user_id, p.username, p.display_name, w.id, w.name, l.created_at
    from public.workout_likes l
    join public.workouts w on w.id = l.workout_id
    join public.profiles p on p.id = l.user_id
    where w.user_id = (select auth.uid()) and l.user_id <> (select auth.uid())
  ) events (kind, actor_id, username, display_name, workout_id, workout_name, at)
  where private.is_member()
  order by at desc
  limit 50;
$$;

revoke all on function public.search_members(text) from public, anon;
revoke all on function public.member_profile(text) from public, anon;
revoke all on function public.feed(uuid, timestamptz, integer) from public, anon;
revoke all on function public.activity() from public, anon;
grant execute on function public.search_members(text) to authenticated;
grant execute on function public.member_profile(text) to authenticated;
grant execute on function public.feed(uuid, timestamptz, integer) to authenticated;
grant execute on function public.activity() to authenticated;

-- ---------------------------------------------------------------------------
-- Invites connect people: redeeming one makes inviter and invitee mutual
-- followers. (Same function as before, plus the two follow rows at the end.)
-- ---------------------------------------------------------------------------
create or replace function public.redeem_invite(
  p_code text,
  p_username text,
  p_display_name text default null,
  p_timezone text default 'America/New_York'
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_invite public.invites%rowtype;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  if exists (select 1 from public.profiles where id = v_uid) then
    raise exception 'already a member' using errcode = 'P0001', hint = 'already_member';
  end if;

  select * into v_invite
  from public.invites
  where code_hash = private.hash_invite_code(p_code)
  for update;

  if not found
    or v_invite.revoked_at is not null
    or v_invite.expires_at <= now()
    or v_invite.uses >= v_invite.max_uses
  then
    raise exception 'invalid or expired invite' using errcode = 'P0001', hint = 'invite_invalid';
  end if;

  update public.invites set uses = uses + 1 where id = v_invite.id;

  insert into public.profiles (id, username, display_name, timezone, invited_by)
  values (v_uid, lower(trim(p_username)), nullif(trim(p_display_name), ''), p_timezone, v_invite.created_by);

  if v_invite.created_by is not null then
    insert into public.follows (follower_id, followee_id, status, accepted_at)
    values (v_uid, v_invite.created_by, 'accepted', now()),
           (v_invite.created_by, v_uid, 'accepted', now())
    on conflict do nothing;
  end if;
end;
$$;

revoke all on function public.redeem_invite(text, text, text, text) from public, anon;
grant execute on function public.redeem_invite(text, text, text, text) to authenticated;

-- Backfill: connect existing members with whoever invited them.
insert into public.follows (follower_id, followee_id, status, accepted_at)
select id, invited_by, 'accepted'::public.follow_status, now() from public.profiles where invited_by is not null
union all
select invited_by, id, 'accepted'::public.follow_status, now() from public.profiles where invited_by is not null
on conflict do nothing;

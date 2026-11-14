-- Profile pictures, post photos, comments, PR badges and unseen activity.
--
-- Images (docs/adr/0007-private-image-storage.md):
--   * Two PRIVATE buckets. Nothing is reachable by URL alone; the app serves
--     images through /api/media, which downloads as the signed-in member, so
--     the storage policies below are the single place visibility is decided.
--   * Avatars: any member can see them (they appear in search and lists).
--   * Workout photos: the owner and their accepted followers, the same rule
--     as the post itself (docs/adr/0003-social-visibility.md).
--   * Object names are `<owner id>/<random uuid>.jpg`. The first folder is the
--     owner, which is what the write policies check.
--
-- Backward compatible: new nullable columns, a new table, and read functions
-- that keep their names and arguments and only gain columns.

-- ---------------------------------------------------------------------------
-- Columns
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column avatar_path text
    constraint profiles_avatar_path check (
      avatar_path is null or avatar_path ~ ('^' || id::text || '/[0-9a-f-]{36}\.jpg$')
    ),
  -- Activity newer than this shows the dot on the heart.
  add column activity_seen_at timestamptz not null default now();

grant update (avatar_path) on public.profiles to authenticated;

alter table public.workouts
  add column photo_path text
    constraint workouts_photo_path check (
      photo_path is null or photo_path ~ ('^' || user_id::text || '/[0-9a-f-]{36}\.jpg$')
    );

-- ---------------------------------------------------------------------------
-- Buckets
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', false, 1048576, array['image/jpeg']),
  ('workout-photos', 'workout-photos', false, 3145728, array['image/jpeg'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- May the caller see this member's posts? Takes text because it's fed from an
-- object name, which must never be able to raise a cast error inside a policy.
create function private.can_view_member(p_owner text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_member() and (
    p_owner = (select auth.uid())::text
    or exists (
      select 1 from public.follows f
      where f.follower_id = (select auth.uid()) and f.followee_id::text = p_owner and f.status = 'accepted'
    )
  );
$$;

-- How many objects the caller already has in a bucket. A function (not a
-- subquery) because a policy on storage.objects can't query storage.objects.
create function private.own_object_count(p_bucket text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int from storage.objects o
  where o.bucket_id = p_bucket and (storage.foldername(o.name))[1] = (select auth.uid())::text;
$$;

revoke all on function private.can_view_member(text) from public, anon;
revoke all on function private.own_object_count(text) from public, anon;
grant execute on function private.can_view_member(text) to authenticated;
grant execute on function private.own_object_count(text) to authenticated;

create policy "avatars: members can view"
  on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (select private.is_member()));

create policy "workout photos: owner and approved followers can view"
  on storage.objects for select to authenticated
  using (bucket_id = 'workout-photos' and private.can_view_member((storage.foldername(name))[1]));

-- Upload only into your own folder, with a well-formed name, and within a
-- per-member object cap so nobody can fill the free-tier bucket.
create policy "avatars: upload your own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (select private.is_member())
    and name ~ ('^' || (select auth.uid())::text || '/[0-9a-f-]{36}\.jpg$')
    and private.own_object_count('avatars') < 5
  );

create policy "workout photos: upload your own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'workout-photos'
    and (select private.is_member())
    and name ~ ('^' || (select auth.uid())::text || '/[0-9a-f-]{36}\.jpg$')
    and private.own_object_count('workout-photos') < 400
  );

create policy "images: delete your own"
  on storage.objects for delete to authenticated
  using (
    bucket_id in ('avatars', 'workout-photos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ---------------------------------------------------------------------------
-- Comments
-- ---------------------------------------------------------------------------
create table public.workout_comments (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references public.workouts (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null constraint workout_comments_body check (char_length(trim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index workout_comments_workout_idx on public.workout_comments (workout_id, created_at);
create index workout_comments_user_idx on public.workout_comments (user_id);

alter table public.workout_comments enable row level security;
revoke all on public.workout_comments from anon, authenticated;
grant select, delete on public.workout_comments to authenticated;
-- user_id and created_at come from defaults; comments can't be edited.
grant insert (workout_id, body) on public.workout_comments to authenticated;

create policy "comments: read on posts you can see"
  on public.workout_comments for select to authenticated
  using (private.can_view_workout(workout_id));

create policy "comments: write on posts you can see"
  on public.workout_comments for insert to authenticated
  with check (user_id = (select auth.uid()) and private.can_view_workout(workout_id));

-- Your own comment, or any comment on your own post (moderation).
create policy "comments: delete yours or on your post"
  on public.workout_comments for delete to authenticated
  using (
    user_id = (select auth.uid())
    or exists (select 1 from public.workouts w where w.id = workout_id and w.user_id = (select auth.uid()))
  );

create trigger workout_comments_rate_limit
  before insert on public.workout_comments
  for each row execute function private.rate_limit_trigger('comment');

-- Comments with their authors. SECURITY DEFINER because profiles are
-- owner-only; the visibility check is the same one the policies use.
create function public.comments_for(p_workout_id uuid)
returns table (
  id uuid, author_id uuid, username text, display_name text, avatar_path text,
  body text, created_at timestamptz, can_delete boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.user_id, p.username, p.display_name, p.avatar_path, c.body, c.created_at,
         c.user_id = (select auth.uid()) or w.user_id = (select auth.uid())
  from public.workout_comments c
  join public.profiles p on p.id = c.user_id
  join public.workouts w on w.id = c.workout_id
  where c.workout_id = p_workout_id and private.can_view_workout(p_workout_id)
  order by c.created_at
  limit 200;
$$;
revoke all on function public.comments_for(uuid) from public, anon;
grant execute on function public.comments_for(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Read functions, redefined with the new columns. A function's return type
-- can't be changed in place, so each is dropped and recreated; the migration
-- is one transaction, so callers never see it missing.
-- ---------------------------------------------------------------------------
drop function public.search_members(text);
create function public.search_members(p_query text)
returns table (id uuid, username text, display_name text, follow_status text, follows_me boolean, avatar_path text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.username, p.display_name,
         coalesce(mine.status::text, 'none'),
         coalesce(theirs.status = 'accepted', false),
         p.avatar_path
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

drop function public.member_profile(text);
create function public.member_profile(p_username text)
returns table (
  id uuid, username text, display_name text,
  followers integer, following integer, workouts integer,
  follow_status text, follows_me boolean, can_view boolean, avatar_path text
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
         p.id = (select auth.uid()) or coalesce(mine.status = 'accepted', false),
         p.avatar_path
  from public.profiles p
  left join public.follows mine on mine.follower_id = (select auth.uid()) and mine.followee_id = p.id
  left join public.follows theirs on theirs.follower_id = p.id and theirs.followee_id = (select auth.uid())
  where private.is_member() and p.username = lower(trim(p_username));
$$;

drop function public.follow_list(text, text, text);
create function public.follow_list(
  p_username text,
  p_kind text,              -- 'followers' | 'following'
  p_query text default null -- optional username/name filter
)
returns table (id uuid, username text, display_name text, follow_status text, follows_me boolean, avatar_path text)
language sql
stable
security definer
set search_path = ''
as $$
  with target as (
    select p.id
    from public.profiles p
    where private.is_member()
      and p.username = lower(trim(p_username))
      and (
        p.id = (select auth.uid())
        or exists (
          select 1 from public.follows f
          where f.follower_id = (select auth.uid()) and f.followee_id = p.id and f.status = 'accepted'
        )
      )
  ),
  people as (
    select case when p_kind = 'followers' then f.follower_id else f.followee_id end as person_id
    from public.follows f, target t
    where f.status = 'accepted'
      and p_kind in ('followers', 'following')
      and (case when p_kind = 'followers' then f.followee_id else f.follower_id end) = t.id
  ),
  needle as (
    select replace(replace(replace(trim(coalesce(p_query, '')), '\', '\\'), '%', '\%'), '_', '\_') as q
  )
  select p.id, p.username, p.display_name,
         case when p.id = (select auth.uid()) then 'self' else coalesce(mine.status::text, 'none') end,
         coalesce(theirs.status = 'accepted', false),
         p.avatar_path
  from people x
  join public.profiles p on p.id = x.person_id
  cross join needle n
  left join public.follows mine on mine.follower_id = (select auth.uid()) and mine.followee_id = p.id
  left join public.follows theirs on theirs.follower_id = p.id and theirs.followee_id = (select auth.uid())
  where char_length(n.q) <= 60
    and (n.q = '' or p.username ilike '%' || n.q || '%' or p.display_name ilike '%' || n.q || '%')
  order by p.username
  limit 500;
$$;

-- Feed posts now carry the author's avatar, an optional photo, the comment
-- count, and a `pr` flag per exercise.
--
-- PR rule: the best set beats everything the author logged for that exercise
-- in earlier workouts (heaviest weight; most reps when there's no weight).
-- A first-ever session isn't a PR: there's nothing to beat yet.
drop function public.feed(uuid, timestamptz, integer);
create function public.feed(p_author uuid default null, p_before timestamptz default null, p_limit integer default 20)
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
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'name', g.name,
          'sets', g.sets,
          'best_weight_kg', g.best_weight_kg,
          'best_reps', g.best_reps,
          'pr', prior.n > 0 and case
            when coalesce(g.best_weight_kg, 0) > 0 then g.best_weight_kg > coalesce(prior.weight_kg, 0)
            else coalesce(g.max_reps, 0) > coalesce(prior.reps, 0)
          end
        ) order by g.position), '[]'::jsonb)
      from (
        select s.exercise_position as position, s.exercise_id, e.name, count(*) as sets,
               -- Best set: heaviest, then most reps (bodyweight sets have null weight).
               (array_agg(s.weight_kg order by s.weight_kg desc nulls last, s.reps desc nulls last))[1] as best_weight_kg,
               (array_agg(s.reps order by s.weight_kg desc nulls last, s.reps desc nulls last))[1] as best_reps,
               max(s.reps) as max_reps
        from public.workout_sets s
        join public.exercises e on e.id = s.exercise_id
        where s.workout_id = p.id
        group by s.exercise_position, s.exercise_id, e.name
      ) g
      left join lateral (
        select max(o.weight_kg) as weight_kg, max(o.reps) as reps, count(*) as n
        from public.workout_sets o
        join public.workouts ow on ow.id = o.workout_id
        where o.user_id = p.user_id
          and o.exercise_id = g.exercise_id
          and o.completed_at is not null
          and ow.ended_at < p.ended_at
      ) prior on true
    ),
    pr.avatar_path,
    p.photo_path,
    (select count(*)::int from public.workout_comments c where c.workout_id = p.id)
  from posts p
  join public.profiles pr on pr.id = p.user_id
  order by p.ended_at desc;
$$;

-- Activity: every pending follow request first (never crowded out by likes),
-- then the 50 most recent other events, which now include comments.
drop function public.activity();
create function public.activity()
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
    where private.is_member() and f.followee_id = (select auth.uid()) and f.status = 'pending'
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
    order by at desc
    limit 50
  );
$$;

-- How many activity events are newer than the last visit to the Activity tab.
create function public.unseen_activity_count()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int
  from public.activity() a
  where a.at > (select p.activity_seen_at from public.profiles p where p.id = (select auth.uid()));
$$;

-- Opening the Activity tab clears the dot. Server time, not the client's.
create function public.mark_activity_seen()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles set activity_seen_at = now() where id = (select auth.uid());
$$;

revoke all on function public.search_members(text) from public, anon;
revoke all on function public.member_profile(text) from public, anon;
revoke all on function public.follow_list(text, text, text) from public, anon;
revoke all on function public.feed(uuid, timestamptz, integer) from public, anon;
revoke all on function public.activity() from public, anon;
revoke all on function public.unseen_activity_count() from public, anon;
revoke all on function public.mark_activity_seen() from public, anon;
grant execute on function public.search_members(text) to authenticated;
grant execute on function public.member_profile(text) to authenticated;
grant execute on function public.follow_list(text, text, text) to authenticated;
grant execute on function public.feed(uuid, timestamptz, integer) to authenticated;
grant execute on function public.activity() to authenticated;
grant execute on function public.unseen_activity_count() to authenticated;
grant execute on function public.mark_activity_seen() to authenticated;

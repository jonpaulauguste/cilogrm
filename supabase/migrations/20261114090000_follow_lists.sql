-- Followers / following lists for a member's profile.
--
-- Same visibility rule as their posts (docs/adr/0003-social-visibility.md):
-- you can see your own lists, and the lists of members whose follow request
-- you've had accepted. Only accepted edges are listed; pending requests stay
-- private to the two people involved (they live in Activity).
--
-- Each row also carries the *caller's* relationship to that person, so the
-- list can render Follow / Requested / Following buttons without N+1 queries.

create function public.follow_list(
  p_username text,
  p_kind text,              -- 'followers' | 'following'
  p_query text default null -- optional username/name filter
)
returns table (id uuid, username text, display_name text, follow_status text, follows_me boolean)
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
    -- Escape LIKE wildcards so a search for "_" matches an underscore literally.
    select replace(replace(replace(trim(coalesce(p_query, '')), '\', '\\'), '%', '\%'), '_', '\_') as q
  )
  select p.id, p.username, p.display_name,
         case when p.id = (select auth.uid()) then 'self' else coalesce(mine.status::text, 'none') end,
         coalesce(theirs.status = 'accepted', false)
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

revoke all on function public.follow_list(text, text, text) from public, anon;
grant execute on function public.follow_list(text, text, text) to authenticated;

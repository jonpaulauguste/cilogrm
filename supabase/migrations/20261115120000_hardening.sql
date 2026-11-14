-- Hardening: account deletion and per-member quotas.
--
-- Account deletion (docs/adr/0008-account-deletion.md): a SECURITY DEFINER
-- function that can only ever delete the caller. The alternative, calling the
-- Auth admin API with the service-role key, would put a key that bypasses all
-- RLS into the web app's environment for the sake of one button.
--
-- Every member-owned table references profiles(id) ON DELETE CASCADE, and
-- profiles references auth.users(id) ON DELETE CASCADE, so deleting the auth
-- user removes everything. One trap: workout_sets.exercise_id is ON DELETE
-- RESTRICT, and the cascade reaches a member's custom exercises before their
-- sets, which would abort the delete. So workouts (and their sets) go first.

create function public.delete_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  delete from public.workouts where user_id = v_uid;
  delete from auth.users where id = v_uid;
end;
$$;
revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;

-- ---------------------------------------------------------------------------
-- Quotas: generous caps that stop a runaway script, not a person.
-- ---------------------------------------------------------------------------
create function private.exercises_quota()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.owner_id is not null
    and (select count(*) from public.exercises where owner_id = new.owner_id) >= 200 then
    raise exception 'custom exercise limit reached' using errcode = 'P0001', hint = 'exercise_limit';
  end if;
  return new;
end;
$$;
create trigger exercises_quota
  before insert on public.exercises
  for each row execute function private.exercises_quota();

create function private.routines_quota()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.routines where user_id = new.user_id) >= 50 then
    raise exception 'routine limit reached' using errcode = 'P0001', hint = 'routine_limit';
  end if;
  return new;
end;
$$;
create trigger routines_quota
  before insert on public.routines
  for each row execute function private.routines_quota();

create function private.workouts_quota()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (
    select count(*) from public.workouts
    where user_id = new.user_id and started_at > now() - interval '1 day'
  ) >= 20 then
    raise exception 'too many workouts today' using errcode = 'P0001', hint = 'workout_limit';
  end if;
  return new;
end;
$$;
create trigger workouts_quota
  before insert on public.workouts
  for each row execute function private.workouts_quota();

revoke all on function private.exercises_quota() from public, anon, authenticated;
revoke all on function private.routines_quota() from public, anon, authenticated;
revoke all on function private.workouts_quota() from public, anon, authenticated;

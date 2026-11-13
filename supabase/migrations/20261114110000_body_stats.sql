-- Body stats for the TDEE calculator.
--
-- Kept in their own owner-only table (not on profiles) because they're
-- health data: profiles are what social features read from, and isolating
-- these means a future change to profile visibility can't leak them.
-- Weight is kg and height cm, like every other stored measurement.
-- Birth year (not date of birth): enough for the formula, less identifying.

create type public.sex_for_formula as enum ('male', 'female', 'unspecified');
create type public.activity_level as enum ('sedentary', 'light', 'moderate', 'very', 'extra');
create type public.weight_goal as enum ('cut', 'maintain', 'bulk');

create table public.body_stats (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  height_cm numeric(4, 1) not null constraint body_stats_height check (height_cm between 100 and 250),
  weight_kg numeric(5, 2) not null constraint body_stats_weight check (weight_kg between 30 and 300),
  birth_year integer not null constraint body_stats_birth_year check (birth_year between 1900 and 2100),
  sex public.sex_for_formula not null,
  activity public.activity_level not null,
  goal public.weight_goal not null,
  updated_at timestamptz not null default now()
);

alter table public.body_stats enable row level security;
revoke all on public.body_stats from anon, authenticated;
grant select, delete on public.body_stats to authenticated;
grant insert (height_cm, weight_kg, birth_year, sex, activity, goal) on public.body_stats to authenticated;
grant update (height_cm, weight_kg, birth_year, sex, activity, goal) on public.body_stats to authenticated;

-- updated_at is server-owned (clients can't set it), like follows.accepted_at.
create function private.body_stats_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger body_stats_touch
  before update on public.body_stats
  for each row execute function private.body_stats_touch();

create policy "body_stats: own row"
  on public.body_stats for select to authenticated
  using ((select private.is_member()) and user_id = (select auth.uid()));
create policy "body_stats: create your own"
  on public.body_stats for insert to authenticated
  with check ((select private.is_member()) and user_id = (select auth.uid()));
create policy "body_stats: update your own"
  on public.body_stats for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "body_stats: delete your own"
  on public.body_stats for delete to authenticated
  using (user_id = (select auth.uid()));

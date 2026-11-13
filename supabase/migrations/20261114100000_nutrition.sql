-- Phase 4: nutrition. Custom foods and a daily food log.
--
-- Design (docs/adr/0004-food-log-snapshots.md):
--   * A log entry stores a *snapshot* of the food (name + macros per 100 g)
--     rather than pointing at a shared food cache. Members can't poison
--     shared data (there is none), editing a custom food never rewrites past
--     days, and Recent / Copy yesterday never need the USDA API again.
--   * Everything is owner-only. Friends' food logs are a later, opt-in feature.
--   * Macros are stored per 100 g; per-entry totals are generated columns, so
--     changing the amount can't leave totals out of sync.

create type public.meal as enum ('breakfast', 'lunch', 'dinner', 'snack');
create type public.food_source as enum ('usda', 'off', 'custom');

-- ---------------------------------------------------------------------------
-- Custom foods (a member's own recipes / products)
-- ---------------------------------------------------------------------------
create table public.custom_foods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null constraint custom_foods_name_length check (char_length(trim(name)) between 1 and 80),
  brand text constraint custom_foods_brand_length check (brand is null or char_length(brand) <= 60),
  kcal_100 numeric(5, 1) not null constraint custom_foods_kcal check (kcal_100 between 0 and 1000),
  protein_100 numeric(4, 1) not null constraint custom_foods_protein check (protein_100 between 0 and 100),
  carbs_100 numeric(4, 1) not null constraint custom_foods_carbs check (carbs_100 between 0 and 100),
  fat_100 numeric(4, 1) not null constraint custom_foods_fat check (fat_100 between 0 and 100),
  serving_g numeric(6, 1) constraint custom_foods_serving check (serving_g is null or serving_g between 0.1 and 5000),
  serving_label text constraint custom_foods_serving_label check (serving_label is null or char_length(serving_label) <= 40),
  created_at timestamptz not null default now()
);
create index custom_foods_user_idx on public.custom_foods (user_id, lower(name));

alter table public.custom_foods enable row level security;
revoke all on public.custom_foods from anon, authenticated;
grant select, delete on public.custom_foods to authenticated;
grant insert (name, brand, kcal_100, protein_100, carbs_100, fat_100, serving_g, serving_label)
  on public.custom_foods to authenticated;

create policy "custom_foods: own rows"
  on public.custom_foods for select to authenticated
  using ((select private.is_member()) and user_id = (select auth.uid()));
create policy "custom_foods: create your own"
  on public.custom_foods for insert to authenticated
  with check ((select private.is_member()) and user_id = (select auth.uid()));
create policy "custom_foods: delete your own"
  on public.custom_foods for delete to authenticated
  using (user_id = (select auth.uid()));

-- Per-member cap: a runaway client can't fill the free-tier database.
create function private.custom_foods_quota()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.custom_foods where user_id = new.user_id) >= 500 then
    raise exception 'custom food limit reached' using errcode = 'P0001', hint = 'custom_food_limit';
  end if;
  return new;
end;
$$;
create trigger custom_foods_quota
  before insert on public.custom_foods
  for each row execute function private.custom_foods_quota();

-- ---------------------------------------------------------------------------
-- Food log
-- ---------------------------------------------------------------------------
create table public.food_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- The member's calendar day (their timezone), chosen by the app.
  logged_on date not null constraint food_logs_date check (logged_on >= date '2020-01-01'),
  meal public.meal not null,
  source public.food_source not null,
  external_id text constraint food_logs_external_id check (external_id is null or char_length(external_id) <= 40),
  custom_food_id uuid references public.custom_foods (id) on delete set null,
  -- Snapshot of the food at log time.
  name text not null constraint food_logs_name_length check (char_length(trim(name)) between 1 and 120),
  brand text constraint food_logs_brand_length check (brand is null or char_length(brand) <= 80),
  kcal_100 numeric(5, 1) not null constraint food_logs_kcal check (kcal_100 between 0 and 1000),
  protein_100 numeric(4, 1) not null constraint food_logs_protein check (protein_100 between 0 and 100),
  carbs_100 numeric(4, 1) not null constraint food_logs_carbs check (carbs_100 between 0 and 100),
  fat_100 numeric(4, 1) not null constraint food_logs_fat check (fat_100 between 0 and 100),
  serving_g numeric(6, 1) constraint food_logs_serving check (serving_g is null or serving_g between 0.1 and 5000),
  serving_label text constraint food_logs_serving_label check (serving_label is null or char_length(serving_label) <= 60),
  quantity_g numeric(6, 1) not null constraint food_logs_quantity check (quantity_g between 0.1 and 5000),
  -- Totals for this entry, always consistent with quantity.
  kcal numeric generated always as (round(quantity_g * kcal_100 / 100, 1)) stored,
  protein_g numeric generated always as (round(quantity_g * protein_100 / 100, 1)) stored,
  carbs_g numeric generated always as (round(quantity_g * carbs_100 / 100, 1)) stored,
  fat_g numeric generated always as (round(quantity_g * fat_100 / 100, 1)) stored,
  created_at timestamptz not null default now(),
  constraint food_logs_source_ref check (
    (source = 'custom') = (external_id is null)
  )
);
create index food_logs_user_day_idx on public.food_logs (user_id, logged_on);
create index food_logs_custom_food_idx on public.food_logs (custom_food_id) where custom_food_id is not null;

alter table public.food_logs enable row level security;
revoke all on public.food_logs from anon, authenticated;
grant select, delete on public.food_logs to authenticated;
grant insert (logged_on, meal, source, external_id, custom_food_id, name, brand,
              kcal_100, protein_100, carbs_100, fat_100, serving_g, serving_label, quantity_g)
  on public.food_logs to authenticated;
-- Editing an entry = changing how much, or which meal. The snapshot is immutable.
grant update (meal, quantity_g) on public.food_logs to authenticated;

create policy "food_logs: own rows"
  on public.food_logs for select to authenticated
  using ((select private.is_member()) and user_id = (select auth.uid()));
create policy "food_logs: log for yourself"
  on public.food_logs for insert to authenticated
  with check (
    (select private.is_member()) and user_id = (select auth.uid())
    -- A custom food reference must be one of your own.
    and (custom_food_id is null or exists (
      select 1 from public.custom_foods c where c.id = custom_food_id and c.user_id = (select auth.uid())
    ))
  );
create policy "food_logs: edit your own"
  on public.food_logs for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "food_logs: delete your own"
  on public.food_logs for delete to authenticated
  using (user_id = (select auth.uid()));

-- Per-day cap (generous; stops runaway loops, not people).
create function private.food_logs_quota()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.food_logs where user_id = new.user_id and logged_on = new.logged_on) >= 100 then
    raise exception 'too many entries for one day' using errcode = 'P0001', hint = 'food_log_limit';
  end if;
  return new;
end;
$$;
create trigger food_logs_quota
  before insert on public.food_logs
  for each row execute function private.food_logs_quota();

-- ---------------------------------------------------------------------------
-- Functions (SECURITY INVOKER: RLS applies, they only see the caller's rows)
-- ---------------------------------------------------------------------------

-- Foods you've logged recently, newest first, one row per food, with the
-- amount you used last time and how often you log it.
create function public.recent_foods(p_limit integer default 30)
returns table (
  source public.food_source, external_id text, custom_food_id uuid, name text, brand text,
  kcal_100 numeric, protein_100 numeric, carbs_100 numeric, fat_100 numeric,
  serving_g numeric, serving_label text, last_quantity_g numeric, times integer, last_logged timestamptz
)
language sql
stable
set search_path = ''
as $$
  select * from (
    select distinct on (l.source, coalesce(l.external_id, l.custom_food_id::text, lower(l.name)))
      l.source, l.external_id, l.custom_food_id, l.name, l.brand,
      l.kcal_100, l.protein_100, l.carbs_100, l.fat_100, l.serving_g, l.serving_label,
      l.quantity_g,
      (count(*) over (partition by l.source, coalesce(l.external_id, l.custom_food_id::text, lower(l.name))))::int,
      l.created_at
    from public.food_logs l
    where l.user_id = (select auth.uid())
      and l.created_at > now() - interval '120 days'
    order by l.source, coalesce(l.external_id, l.custom_food_id::text, lower(l.name)), l.created_at desc
  ) r
  order by r.created_at desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;

-- Copy every entry from one day to another (e.g. "copy yesterday").
-- Returns how many entries were copied.
create function public.copy_food_day(p_from date, p_to date)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_count integer;
begin
  if p_from = p_to then
    raise exception 'source and target day are the same' using errcode = 'P0001', hint = 'same_day';
  end if;
  insert into public.food_logs (logged_on, meal, source, external_id, custom_food_id, name, brand,
                                kcal_100, protein_100, carbs_100, fat_100, serving_g, serving_label, quantity_g)
  select p_to, meal, source, external_id, custom_food_id, name, brand,
         kcal_100, protein_100, carbs_100, fat_100, serving_g, serving_label, quantity_g
  from public.food_logs
  where user_id = (select auth.uid()) and logged_on = p_from
  order by created_at;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.recent_foods(integer) from public, anon;
revoke all on function public.copy_food_day(date, date) from public, anon;
grant execute on function public.recent_foods(integer) to authenticated;
grant execute on function public.copy_food_day(date, date) to authenticated;

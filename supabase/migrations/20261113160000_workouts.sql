-- Phase 2: exercises, routines (your split) and workout logging.
--
-- Ownership pattern: every child row carries user_id, and a composite foreign
-- key (parent_id, user_id) → parent(id, user_id) guarantees it matches the
-- parent's owner. RLS can then check `user_id = auth.uid()` on every table
-- without joins, and nobody can attach rows to someone else's routine/workout.
--
-- Weights are stored in kg (numeric, 2 dp); the UI converts to the member's unit.

create type public.exercise_kind as enum ('weight_reps', 'bodyweight_reps');

-- ---------------------------------------------------------------------------
-- Exercises: a shared catalog (owner_id null) plus members' custom exercises.
-- ---------------------------------------------------------------------------
create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles (id) on delete cascade,
  name text not null constraint exercises_name_length check (char_length(trim(name)) between 1 and 60),
  muscle_group text not null default 'other'
    constraint exercises_muscle_group check (muscle_group in
      ('chest', 'back', 'shoulders', 'biceps', 'triceps', 'legs', 'glutes', 'core', 'full_body', 'other')),
  kind public.exercise_kind not null default 'weight_reps',
  created_at timestamptz not null default now()
);

-- One name per owner (catalog counts as one owner), case-insensitive.
create unique index exercises_owner_name_key
  on public.exercises (coalesce(owner_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(name));

-- ---------------------------------------------------------------------------
-- Routines: the member's split ("Push", "Pull", "Legs").
-- ---------------------------------------------------------------------------
create table public.routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null constraint routines_name_length check (char_length(trim(name)) between 1 and 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index routines_user_idx on public.routines (user_id, created_at);

create table public.routine_exercises (
  id uuid primary key default gen_random_uuid(),
  routine_id uuid not null,
  user_id uuid not null,
  exercise_id uuid not null references public.exercises (id) on delete cascade,
  position smallint not null constraint routine_exercises_position check (position between 0 and 49),
  target_sets smallint not null default 3 constraint routine_exercises_sets check (target_sets between 1 and 10),
  target_reps smallint not null default 10 constraint routine_exercises_reps check (target_reps between 1 and 100),
  foreign key (routine_id, user_id) references public.routines (id, user_id) on delete cascade,
  unique (routine_id, position)
);
create index routine_exercises_exercise_idx on public.routine_exercises (exercise_id);

-- ---------------------------------------------------------------------------
-- Workouts and sets.
-- ---------------------------------------------------------------------------
create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  routine_id uuid references public.routines (id) on delete set null,
  name text not null constraint workouts_name_length check (char_length(trim(name)) between 1 and 40),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  constraint workouts_time_order check (ended_at is null or ended_at >= started_at),
  unique (id, user_id)
);
create index workouts_user_started_idx on public.workouts (user_id, started_at desc);
-- At most one workout in progress per member.
create unique index workouts_one_active_idx on public.workouts (user_id) where ended_at is null;

create table public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null,
  user_id uuid not null,
  exercise_id uuid not null references public.exercises (id) on delete restrict,
  -- Order of the exercise within the workout, then of the set within it.
  exercise_position smallint not null constraint workout_sets_exercise_position check (exercise_position between 0 and 49),
  set_number smallint not null constraint workout_sets_set_number check (set_number between 1 and 20),
  weight_kg numeric(6, 2) constraint workout_sets_weight check (weight_kg between 0 and 1000),
  reps smallint constraint workout_sets_reps check (reps between 0 and 1000),
  completed_at timestamptz,
  foreign key (workout_id, user_id) references public.workouts (id, user_id) on delete cascade,
  unique (workout_id, exercise_position, set_number)
);
create index workout_sets_user_exercise_idx on public.workout_sets (user_id, exercise_id);

-- ---------------------------------------------------------------------------
-- RLS: members only, own rows only. `(select …)` makes Postgres evaluate the
-- helpers once per query instead of once per row.
-- ---------------------------------------------------------------------------
alter table public.exercises enable row level security;
alter table public.routines enable row level security;
alter table public.routine_exercises enable row level security;
alter table public.workouts enable row level security;
alter table public.workout_sets enable row level security;

revoke all on public.exercises, public.routines, public.routine_exercises, public.workouts, public.workout_sets
  from anon, authenticated;

grant select, insert, delete on public.exercises to authenticated;
grant select, insert, update, delete on public.routines, public.routine_exercises, public.workouts, public.workout_sets
  to authenticated;

create policy "exercises: members read the catalog and their own"
  on public.exercises for select to authenticated
  using ((select private.is_member()) and (owner_id is null or owner_id = (select auth.uid())));

create policy "exercises: members add their own"
  on public.exercises for insert to authenticated
  with check ((select private.is_member()) and owner_id = (select auth.uid()));

create policy "exercises: members delete their own"
  on public.exercises for delete to authenticated
  using (owner_id = (select auth.uid()));

-- Same rule for every owned table.
do $$
declare t text;
begin
  foreach t in array array['routines', 'routine_exercises', 'workouts', 'workout_sets'] loop
    execute format(
      'create policy "%1$s: members manage their own" on public.%1$I for all to authenticated
         using ((select private.is_member()) and user_id = (select auth.uid()))
         with check ((select private.is_member()) and user_id = (select auth.uid()))',
      t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Functions (SECURITY INVOKER: RLS applies to everything they touch).
-- ---------------------------------------------------------------------------

-- Replace a routine's name and exercise list atomically. Creates it when p_id is null (the default).
-- p_items: [{ "exercise_id": uuid, "target_sets": int, "target_reps": int }, ...] in order.
create function public.save_routine(p_name text, p_items jsonb, p_id uuid default null)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_id uuid := p_id;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'a routine needs 1-50 exercises' using errcode = '22023', hint = 'routine_items';
  end if;

  if v_id is null then
    insert into public.routines (user_id, name) values (v_uid, trim(p_name)) returning id into v_id;
  else
    update public.routines set name = trim(p_name), updated_at = now() where id = v_id;
    if not found then
      raise exception 'routine not found' using errcode = 'P0002', hint = 'not_found';
    end if;
    delete from public.routine_exercises where routine_id = v_id;
  end if;

  insert into public.routine_exercises (routine_id, user_id, exercise_id, position, target_sets, target_reps)
  select v_id, v_uid, (item ->> 'exercise_id')::uuid, (ord - 1)::smallint,
         coalesce((item ->> 'target_sets')::smallint, 3), coalesce((item ->> 'target_reps')::smallint, 10)
  from jsonb_array_elements(p_items) with ordinality as t(item, ord);

  return v_id;
end;
$$;

-- The sets from the most recent finished workout that included each exercise:
-- "last time" values used to prefill a new session.
create function public.previous_sets(p_exercise_ids uuid[])
returns table (exercise_id uuid, set_number smallint, weight_kg numeric, reps smallint)
language sql
stable
security invoker
set search_path = ''
as $$
  with latest as (
    select distinct on (s.exercise_id) s.exercise_id, s.workout_id
    from public.workout_sets s
    join public.workouts w on w.id = s.workout_id
    where s.exercise_id = any (p_exercise_ids)
      and w.ended_at is not null
      and s.completed_at is not null
    order by s.exercise_id, w.started_at desc
  )
  select s.exercise_id, s.set_number, s.weight_kg, s.reps
  from public.workout_sets s
  join latest l on l.exercise_id = s.exercise_id and l.workout_id = s.workout_id
  where s.completed_at is not null
  order by s.exercise_id, s.set_number;
$$;

-- Start a session from a routine: one row per target set, prefilled with last
-- time's weight/reps for that set (or the routine's target reps).
create function public.start_workout(p_routine_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_name text;
  v_workout uuid;
begin
  select name into v_name from public.routines where id = p_routine_id;
  if not found then
    raise exception 'routine not found' using errcode = 'P0002', hint = 'not_found';
  end if;

  insert into public.workouts (user_id, routine_id, name)
  values (v_uid, p_routine_id, v_name)
  returning id into v_workout;

  insert into public.workout_sets (workout_id, user_id, exercise_id, exercise_position, set_number, weight_kg, reps)
  select v_workout, v_uid, re.exercise_id, re.position, n::smallint, prev.weight_kg, coalesce(prev.reps, re.target_reps)
  from public.routine_exercises re
  cross join generate_series(1, re.target_sets) as n
  left join public.previous_sets(array(select exercise_id from public.routine_exercises where routine_id = p_routine_id)) prev
    on prev.exercise_id = re.exercise_id and prev.set_number = n
  where re.routine_id = p_routine_id;

  return v_workout;
exception
  when unique_violation then
    raise exception 'finish your current workout first' using errcode = 'P0001', hint = 'workout_active';
end;
$$;

-- Finish: drop sets that were never logged, stamp the end time.
create function public.finish_workout(p_workout_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from public.workout_sets where workout_id = p_workout_id and completed_at is null;
  update public.workouts set ended_at = now() where id = p_workout_id and ended_at is null;
  if not found then
    raise exception 'workout not found' using errcode = 'P0002', hint = 'not_found';
  end if;
end;
$$;

-- Logged sets per calendar day *in the member's timezone*, for the heatmap.
create function public.activity_by_day(p_from date, p_to date)
returns table (day date, sets integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select (s.completed_at at time zone p.timezone)::date as day, count(*)::integer as sets
  from public.workout_sets s
  join public.profiles p on p.id = s.user_id
  where s.completed_at is not null
    and (s.completed_at at time zone p.timezone)::date between p_from and p_to
  group by 1
  order by 1;
$$;

revoke all on function public.save_routine(text, jsonb, uuid) from public, anon;
revoke all on function public.previous_sets(uuid[]) from public, anon;
revoke all on function public.start_workout(uuid) from public, anon;
revoke all on function public.finish_workout(uuid) from public, anon;
revoke all on function public.activity_by_day(date, date) from public, anon;
grant execute on function public.save_routine(text, jsonb, uuid) to authenticated;
grant execute on function public.previous_sets(uuid[]) to authenticated;
grant execute on function public.start_workout(uuid) to authenticated;
grant execute on function public.finish_workout(uuid) to authenticated;
grant execute on function public.activity_by_day(date, date) to authenticated;

-- ---------------------------------------------------------------------------
-- Catalog: common gym exercises (members can add their own).
-- ---------------------------------------------------------------------------
insert into public.exercises (name, muscle_group, kind) values
  ('Bench Press (Barbell)', 'chest', 'weight_reps'),
  ('Bench Press (Dumbbell)', 'chest', 'weight_reps'),
  ('Incline Bench Press (Barbell)', 'chest', 'weight_reps'),
  ('Incline Bench Press (Dumbbell)', 'chest', 'weight_reps'),
  ('Chest Press (Machine)', 'chest', 'weight_reps'),
  ('Incline Chest Press (Machine)', 'chest', 'weight_reps'),
  ('Chest Fly (Machine)', 'chest', 'weight_reps'),
  ('Cable Fly', 'chest', 'weight_reps'),
  ('Dumbbell Fly', 'chest', 'weight_reps'),
  ('Push-up', 'chest', 'bodyweight_reps'),
  ('Dips', 'chest', 'bodyweight_reps'),
  ('Pull-up', 'back', 'bodyweight_reps'),
  ('Chin-up', 'back', 'bodyweight_reps'),
  ('Lat Pulldown (Cable)', 'back', 'weight_reps'),
  ('Seated Cable Row', 'back', 'weight_reps'),
  ('Seated Row (Machine)', 'back', 'weight_reps'),
  ('Bent Over Row (Barbell)', 'back', 'weight_reps'),
  ('Dumbbell Row', 'back', 'weight_reps'),
  ('T-Bar Row', 'back', 'weight_reps'),
  ('Deadlift (Barbell)', 'back', 'weight_reps'),
  ('Face Pull', 'shoulders', 'weight_reps'),
  ('Overhead Press (Barbell)', 'shoulders', 'weight_reps'),
  ('Shoulder Press (Dumbbell)', 'shoulders', 'weight_reps'),
  ('Shoulder Press (Machine)', 'shoulders', 'weight_reps'),
  ('Lateral Raise (Dumbbell)', 'shoulders', 'weight_reps'),
  ('Lateral Raise (Cable)', 'shoulders', 'weight_reps'),
  ('Rear Delt Fly (Machine)', 'shoulders', 'weight_reps'),
  ('Shrug (Dumbbell)', 'shoulders', 'weight_reps'),
  ('Bicep Curl (Barbell)', 'biceps', 'weight_reps'),
  ('Bicep Curl (Dumbbell)', 'biceps', 'weight_reps'),
  ('Hammer Curl (Dumbbell)', 'biceps', 'weight_reps'),
  ('Preacher Curl', 'biceps', 'weight_reps'),
  ('Cable Curl', 'biceps', 'weight_reps'),
  ('Triceps Pushdown (Cable)', 'triceps', 'weight_reps'),
  ('Overhead Triceps Extension (Cable)', 'triceps', 'weight_reps'),
  ('Skull Crusher', 'triceps', 'weight_reps'),
  ('Close-Grip Bench Press', 'triceps', 'weight_reps'),
  ('Squat (Barbell)', 'legs', 'weight_reps'),
  ('Front Squat', 'legs', 'weight_reps'),
  ('Hack Squat (Machine)', 'legs', 'weight_reps'),
  ('Leg Press (Machine)', 'legs', 'weight_reps'),
  ('Leg Extension (Machine)', 'legs', 'weight_reps'),
  ('Lying Leg Curl (Machine)', 'legs', 'weight_reps'),
  ('Seated Leg Curl (Machine)', 'legs', 'weight_reps'),
  ('Romanian Deadlift (Barbell)', 'legs', 'weight_reps'),
  ('Bulgarian Split Squat', 'legs', 'weight_reps'),
  ('Walking Lunge (Dumbbell)', 'legs', 'weight_reps'),
  ('Standing Calf Raise', 'legs', 'weight_reps'),
  ('Seated Calf Raise', 'legs', 'weight_reps'),
  ('Hip Thrust (Barbell)', 'glutes', 'weight_reps'),
  ('Hip Abduction (Machine)', 'glutes', 'weight_reps'),
  ('Glute Kickback (Cable)', 'glutes', 'weight_reps'),
  ('Crunch (Cable)', 'core', 'weight_reps'),
  ('Hanging Leg Raise', 'core', 'bodyweight_reps'),
  ('Ab Wheel Rollout', 'core', 'bodyweight_reps'),
  ('Sit-up', 'core', 'bodyweight_reps');

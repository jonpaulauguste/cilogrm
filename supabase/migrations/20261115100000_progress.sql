-- Phase 5: progress per exercise.
--
-- Both functions are SECURITY INVOKER, so RLS limits them to the caller's own
-- workouts and sets. Estimated one-rep max uses the Epley formula,
-- weight × (1 + reps / 30), and a single is taken at face value. Sets above
-- 12 reps are left out of the estimate: the formula drifts badly up there.

-- One row per finished workout that included the exercise, oldest first.
create function public.exercise_progress(p_exercise_id uuid)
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
    w.id,
    (w.ended_at at time zone p.timezone)::date,
    count(*)::int,
    -- Best set: heaviest, then most reps (same rule as the feed).
    (array_agg(s.weight_kg order by s.weight_kg desc nulls last, s.reps desc nulls last))[1],
    (array_agg(s.reps order by s.weight_kg desc nulls last, s.reps desc nulls last))[1]::int,
    max(s.reps)::int,
    round(max(
      case
        when s.weight_kg is null or s.weight_kg = 0 or s.reps is null or s.reps < 1 or s.reps > 12 then null
        when s.reps = 1 then s.weight_kg
        else s.weight_kg * (1 + s.reps / 30.0)
      end
    ), 2),
    coalesce(sum(s.weight_kg * s.reps), 0)
  from public.workout_sets s
  join public.workouts w on w.id = s.workout_id
  join public.profiles p on p.id = w.user_id
  where s.exercise_id = p_exercise_id
    and s.user_id = (select auth.uid())
    and s.completed_at is not null
    and w.ended_at is not null
  group by w.id, w.ended_at, p.timezone
  order by w.ended_at;
$$;

-- Every exercise the caller has logged, most recent first, for the index page.
create function public.logged_exercises()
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
         count(distinct w.id)::int,
         max(w.ended_at),
         max(s.weight_kg),
         max(s.reps)::int
  from public.workout_sets s
  join public.workouts w on w.id = s.workout_id
  join public.exercises e on e.id = s.exercise_id
  where s.user_id = (select auth.uid())
    and s.completed_at is not null
    and w.ended_at is not null
  group by e.id, e.name, e.kind
  order by max(w.ended_at) desc;
$$;

revoke all on function public.exercise_progress(uuid) from public, anon;
revoke all on function public.logged_exercises() from public, anon;
grant execute on function public.exercise_progress(uuid) to authenticated;
grant execute on function public.logged_exercises() to authenticated;

-- Flexible live sessions and training details.
--
-- * Sets get their ids from the client (crypto.randomUUID), so saving is an
--   idempotent upsert: a retried or queued save can't create a duplicate.
-- * Exercises can be reordered mid-workout. That rewrites exercise_position
--   on several rows at once, which would trip the per-row uniqueness check
--   halfway through a swap, so the constraint is checked at commit instead.
-- * Notes on a workout, RPE on a set, and a rest-timer default per member.

alter table public.workout_sets
  drop constraint workout_sets_workout_id_exercise_position_set_number_key,
  add constraint workout_sets_workout_id_exercise_position_set_number_key
    unique (workout_id, exercise_position, set_number) deferrable initially deferred;

alter table public.workouts
  add column notes text constraint workouts_notes_length check (char_length(notes) <= 1000);

-- Rate of perceived exertion, 6 to 10 in half steps (the range lifters use).
alter table public.workout_sets
  add column rpe numeric(3, 1)
    constraint workout_sets_rpe check (rpe between 6 and 10 and rpe * 2 = floor(rpe * 2));

alter table public.profiles
  add column rest_seconds smallint not null default 90
    constraint profiles_rest_seconds check (rest_seconds between 15 and 600);
grant update (rest_seconds) on public.profiles to authenticated;

-- A workout without a routine. Same rules as start_workout: one active
-- workout per member (the unique index), and the daily quota trigger.
create function public.start_empty_workout(p_name text default 'Workout')
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_workout uuid;
begin
  insert into public.workouts (user_id, name)
  values ((select auth.uid()), coalesce(nullif(trim(p_name), ''), 'Workout'))
  returning id into v_workout;
  return v_workout;
exception
  when unique_violation then
    raise exception 'finish your current workout first' using errcode = 'P0001', hint = 'workout_active';
end;
$$;
revoke all on function public.start_empty_workout(text) from public, anon;
grant execute on function public.start_empty_workout(text) to authenticated;

-- The live session's save: the whole set list of one workout as the client
-- holds it, plus ids it removed, in one transaction. Ids come from the client,
-- so a retried save is an upsert of the same rows, never a duplicate.
-- Positions and set numbers are rewritten freely (reordering); the
-- deferred unique check runs once at commit.
--
-- Security invoker: RLS decides. The workout must be the caller's (the
-- (workout_id, user_id) foreign key plus the owner policy), and an id that
-- belongs to someone else's row can't be updated.
create function public.save_sets(p_workout uuid, p_sets jsonb, p_deleted uuid[] default '{}')
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if jsonb_typeof(p_sets) <> 'array' or jsonb_array_length(p_sets) > 400 then
    raise exception 'invalid sets' using errcode = '22023', hint = 'invalid';
  end if;

  delete from public.workout_sets
  where workout_id = p_workout and id = any (coalesce(p_deleted, '{}'));

  insert into public.workout_sets (
    id, workout_id, user_id, exercise_id, exercise_position, set_number,
    weight_kg, reps, rpe, completed_at
  )
  select (x ->> 'id')::uuid, p_workout, (select auth.uid()), (x ->> 'exercise_id')::uuid,
         (x ->> 'position')::smallint, (x ->> 'set_number')::smallint,
         (x ->> 'weight_kg')::numeric, (x ->> 'reps')::smallint, (x ->> 'rpe')::numeric,
         -- Done: when the client says it was ticked (never in the future), else now.
         case when (x ->> 'done')::boolean
              then least(coalesce((x ->> 'completed_at')::timestamptz, now()), now())
         end
  from jsonb_array_elements(p_sets) x
  on conflict (id) do update set
    exercise_id = excluded.exercise_id,
    exercise_position = excluded.exercise_position,
    set_number = excluded.set_number,
    weight_kg = excluded.weight_kg,
    reps = excluded.reps,
    rpe = excluded.rpe,
    -- Keep the first tick's time; unticking clears it.
    completed_at = case when excluded.completed_at is null then null
                        else coalesce(public.workout_sets.completed_at, excluded.completed_at) end
  where public.workout_sets.workout_id = p_workout;
end;
$$;
revoke all on function public.save_sets(uuid, jsonb, uuid[]) from public, anon;
grant execute on function public.save_sets(uuid, jsonb, uuid[]) to authenticated;

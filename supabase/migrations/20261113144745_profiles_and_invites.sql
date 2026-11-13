-- Phase 1: membership (profiles) and invite-only access.
--
-- Model (docs/adr/0002-invite-gate.md):
--   * Anyone can authenticate with Google, but an auth user is inert until it
--     owns a row in public.profiles ("is a member").
--   * A profile can only be created by public.redeem_invite(), which consumes
--     a valid invite code. There is no INSERT policy on profiles.
--   * Every future table's RLS requires public.is_member(), so a signed-in
--     stranger can read and write nothing.
--
-- Conventions: RLS on every table, deny by default; explicit column grants;
-- SECURITY DEFINER functions pin `search_path = ''` and fully qualify names.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.weight_unit as enum ('kg', 'lb');

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  -- Lowercase only, so uniqueness is case-insensitive without citext.
  username text not null unique
    constraint profiles_username_format check (username ~ '^[a-z0-9_.]{3,20}$'),
  display_name text
    constraint profiles_display_name_length check (char_length(display_name) between 1 and 40),
  unit_pref public.weight_unit not null default 'kg',
  -- IANA zone; decides which calendar day a workout lands on.
  timezone text not null default 'America/New_York',
  kcal_target integer constraint profiles_kcal_range check (kcal_target between 800 and 10000),
  protein_target_g integer constraint profiles_protein_range check (protein_target_g between 0 and 1000),
  carbs_target_g integer constraint profiles_carbs_range check (carbs_target_g between 0 and 2000),
  fat_target_g integer constraint profiles_fat_range check (fat_target_g between 0 and 1000),
  invited_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is
  'One row per member. Created only via redeem_invite(); existence = membership.';

create index profiles_invited_by_idx on public.profiles (invited_by);

-- Timezones can't be checked with a CHECK constraint (needs a catalog lookup),
-- so validate in a trigger, and keep updated_at honest while we're here.
create function public.profiles_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'invalid timezone: %', new.timezone
      using errcode = '22023', hint = 'invalid_timezone';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_before_write
  before insert or update on public.profiles
  for each row execute function public.profiles_before_write();

-- ---------------------------------------------------------------------------
-- Membership helper, used by RLS policies on every member-only table.
-- SECURITY DEFINER so it can see the caller's profile row regardless of the
-- caller's own policies (and without recursion).
-- ---------------------------------------------------------------------------
create function public.is_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()));
$$;

-- ---------------------------------------------------------------------------
-- Invites
-- ---------------------------------------------------------------------------
create table public.invites (
  id uuid primary key default gen_random_uuid(),
  -- SHA-256 of the normalised code. The plaintext is shown once, never stored,
  -- so a database leak doesn't leak usable invites.
  code_hash bytea not null unique,
  -- NULL = bootstrap invite created by an admin (no inviting member).
  created_by uuid references public.profiles (id) on delete cascade,
  max_uses smallint not null default 1 constraint invites_max_uses_range check (max_uses between 1 and 50),
  uses smallint not null default 0,
  expires_at timestamptz not null default now() + interval '14 days',
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint invites_uses_range check (uses between 0 and max_uses)
);

create index invites_created_by_idx on public.invites (created_by);

-- Normalise user input: case-insensitive, ignore dashes/spaces.
create function public.normalize_invite_code(p_code text)
returns text
language sql
immutable
set search_path = ''
as $$
  select upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
$$;

create function public.hash_invite_code(p_code text)
returns bytea
language sql
immutable
set search_path = ''
as $$
  select extensions.digest(convert_to(public.normalize_invite_code(p_code), 'UTF8'), 'sha256');
$$;

-- 12 symbols from a 31-character alphabet without look-alikes (no 0/O, 1/I/L):
-- ~59 bits of entropy. With expiry, single use and API rate limits, guessing is
-- not a practical attack. Rejection sampling avoids modulo bias.
create function public.generate_invite_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  code text := '';
  b int;
begin
  while char_length(code) < 12 loop
    b := get_byte(extensions.gen_random_bytes(1), 0);
    if b < 248 then -- 248 = 31 * 8, the largest multiple of 31 below 256
      code := code || substr(alphabet, (b % 31) + 1, 1);
    end if;
  end loop;
  return substr(code, 1, 4) || '-' || substr(code, 5, 4) || '-' || substr(code, 9, 4);
end;
$$;

-- Member creates an invite. Returns the plaintext code exactly once.
create function public.create_invite(p_max_uses smallint default 1)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_code text;
begin
  if v_uid is null or not public.is_member() then
    raise exception 'only members can invite' using errcode = '42501';
  end if;

  if (
    select count(*) from public.invites
    where created_by = v_uid and revoked_at is null and expires_at > now() and uses < max_uses
  ) >= 10 then
    raise exception 'too many active invites' using errcode = 'P0001', hint = 'invite_limit';
  end if;

  v_code := public.generate_invite_code();
  insert into public.invites (code_hash, created_by, max_uses)
  values (public.hash_invite_code(v_code), v_uid, p_max_uses);
  return v_code;
end;
$$;

-- Bootstrap: the first member (the owner) needs an invite before anyone can
-- invite them. Only callable by privileged roles (SQL editor / service role).
create function public.admin_create_invite(p_max_uses smallint default 1)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text := public.generate_invite_code();
begin
  insert into public.invites (code_hash, created_by, max_uses)
  values (public.hash_invite_code(v_code), null, p_max_uses);
  return v_code;
end;
$$;

-- The only way to become a member. Atomic: the invite use and the profile are
-- one transaction, so a failed profile insert (e.g. username taken) doesn't
-- burn the invite.
create function public.redeem_invite(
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

  -- Lock the row so two people can't race the last use.
  select * into v_invite
  from public.invites
  where code_hash = public.hash_invite_code(p_code)
  for update;

  -- One message for every failure mode: don't tell an attacker whether a code
  -- exists, expired or was used up.
  if not found
    or v_invite.revoked_at is not null
    or v_invite.expires_at <= now()
    or v_invite.uses >= v_invite.max_uses
  then
    raise exception 'invalid or expired invite' using errcode = 'P0001', hint = 'invite_invalid';
  end if;

  update public.invites set uses = uses + 1 where id = v_invite.id;

  insert into public.profiles (id, username, display_name, timezone, invited_by)
  values (
    v_uid,
    lower(trim(p_username)),
    nullif(trim(p_display_name), ''),
    p_timezone,
    v_invite.created_by
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security + privileges (deny by default, then grant precisely)
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.invites enable row level security;

-- Supabase grants broad table privileges to anon/authenticated by default;
-- take them all back and grant only what each role needs.
revoke all on public.profiles from anon, authenticated;
revoke all on public.invites from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (username, display_name, unit_pref, timezone, kcal_target, protein_target_g, carbs_target_g, fat_target_g)
  on public.profiles to authenticated;

-- code_hash is deliberately not selectable.
grant select (id, created_by, max_uses, uses, expires_at, revoked_at, created_at)
  on public.invites to authenticated;
grant update (revoked_at) on public.invites to authenticated;

create policy "profiles: members read their own"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

create policy "profiles: members update their own"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "invites: creators read their own"
  on public.invites for select to authenticated
  using (created_by = (select auth.uid()));

create policy "invites: creators revoke their own"
  on public.invites for update to authenticated
  using (created_by = (select auth.uid()))
  with check (created_by = (select auth.uid()));

-- Functions are executable by PUBLIC by default; lock them down.
revoke all on function public.profiles_before_write() from public, anon, authenticated;
revoke all on function public.is_member() from public, anon, authenticated;
revoke all on function public.normalize_invite_code(text) from public, anon, authenticated;
revoke all on function public.hash_invite_code(text) from public, anon, authenticated;
revoke all on function public.generate_invite_code() from public, anon, authenticated;
revoke all on function public.create_invite(smallint) from public, anon, authenticated;
revoke all on function public.admin_create_invite(smallint) from public, anon, authenticated;
revoke all on function public.redeem_invite(text, text, text, text) from public, anon, authenticated;

grant execute on function public.is_member() to authenticated;
grant execute on function public.create_invite(smallint) to authenticated;
grant execute on function public.redeem_invite(text, text, text, text) to authenticated;

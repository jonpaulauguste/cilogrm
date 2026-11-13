-- Move internal helpers out of the API-exposed `public` schema.
--
-- PostgREST exposes every function in `public` at /rest/v1/rpc/<name>. Even
-- when EXECUTE is revoked, internal helpers don't belong there. The Supabase
-- security advisor flagged `is_member()` (harmless, but needlessly exposed).
-- `private` is not in the API's exposed schemas, so nothing in it is reachable
-- over HTTP; RLS policies and SECURITY DEFINER functions can still use it.
--
-- Only create_invite() and redeem_invite() stay in `public`: members call them.

create schema if not exists private;
revoke all on schema private from public, anon;
-- RLS policies run as the caller, so authenticated must be able to reach
-- private.is_member() (but nothing else in the schema).
grant usage on schema private to authenticated;

alter function public.is_member() set schema private;
alter function public.normalize_invite_code(text) set schema private;
alter function public.hash_invite_code(text) set schema private;
alter function public.generate_invite_code() set schema private;
alter function public.admin_create_invite(smallint) set schema private;
alter function public.profiles_before_write() set schema private;

-- Function bodies reference each other by schema-qualified name, which is text
-- and doesn't follow ALTER ... SET SCHEMA, so recreate the ones that call helpers.

create or replace function private.hash_invite_code(p_code text)
returns bytea
language sql
immutable
set search_path = ''
as $$
  select extensions.digest(convert_to(private.normalize_invite_code(p_code), 'UTF8'), 'sha256');
$$;

create or replace function private.admin_create_invite(p_max_uses smallint default 1)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text := private.generate_invite_code();
begin
  insert into public.invites (code_hash, created_by, max_uses)
  values (private.hash_invite_code(v_code), null, p_max_uses);
  return v_code;
end;
$$;

create or replace function public.create_invite(p_max_uses smallint default 1)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_code text;
begin
  if v_uid is null or not private.is_member() then
    raise exception 'only members can invite' using errcode = '42501';
  end if;

  if (
    select count(*) from public.invites
    where created_by = v_uid and revoked_at is null and expires_at > now() and uses < max_uses
  ) >= 10 then
    raise exception 'too many active invites' using errcode = 'P0001', hint = 'invite_limit';
  end if;

  v_code := private.generate_invite_code();
  insert into public.invites (code_hash, created_by, max_uses)
  values (private.hash_invite_code(v_code), v_uid, p_max_uses);
  return v_code;
end;
$$;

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

  -- Lock the row so two people can't race the last use.
  select * into v_invite
  from public.invites
  where code_hash = private.hash_invite_code(p_code)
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

-- CREATE OR REPLACE keeps existing grants, but be explicit about the surface.
revoke all on function private.hash_invite_code(text) from public, anon, authenticated;
revoke all on function private.admin_create_invite(smallint) from public, anon, authenticated;
revoke all on function public.create_invite(smallint) from public, anon;
revoke all on function public.redeem_invite(text, text, text, text) from public, anon;
grant execute on function public.create_invite(smallint) to authenticated;
grant execute on function public.redeem_invite(text, text, text, text) to authenticated;
grant execute on function private.is_member() to authenticated;

-- Supabase's managed "auto-enable RLS" event-trigger function (cloud projects
-- only) sits in `public` with EXECUTE granted to API roles. Calling it over
-- RPC can't do anything (event-trigger functions only run as triggers), but
-- there's no reason to expose it. Event triggers don't need the privilege.
do $$
begin
  if exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'rls_auto_enable'
  ) then
    execute 'revoke execute on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end;
$$;

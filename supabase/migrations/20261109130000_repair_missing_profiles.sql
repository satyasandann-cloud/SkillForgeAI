-- SkillForge AI — repair profile provisioning for existing and future auth users.
--
-- Context:
--   public.profiles is intentionally locked down with RLS and has NO insert
--   policy. Profile rows are created only by the SECURITY DEFINER trigger on
--   auth.users. Auth users created before that trigger existed (or before it
--   was actually deployed) never received a row. Signing out and back in does
--   not replay the auth.users INSERT, so those users remain without a profile.
--
-- This migration is idempotent and safe to re-run. It:
--   1. (re)creates the hardened SECURITY DEFINER trigger function
--   2. (re)creates the auth.users trigger
--   3. backfills profiles for existing auth users that have no row
--   4. leaves the profiles table structure and all RLS policies untouched

-- 1. Hardened trigger function.
--    - search_path = '' prevents search_path hijacking.
--    - every database object is schema-qualified.
--    - SECURITY DEFINER lets the trigger insert while RLS remains enabled and
--      no client INSERT policy exists.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    new.email
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

-- 2. (Re)create the trigger so every future signup gets a profile.
drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- 3. Only the trigger (and the trusted migration owner) may execute the
--    function directly. This keeps it off the PostgREST/RPC surface.
revoke all on function public.handle_new_user() from public;
revoke all on function public.handle_new_user() from anon;
revoke all on function public.handle_new_user() from authenticated;

-- The SECURITY DEFINER privilege context must have a trusted, stable owner.
-- Supabase migrations run as postgres.
alter function public.handle_new_user() owner to postgres;

-- 4. Backfill existing auth users. Existing profile rows are never updated,
--    so all current profile data is preserved. The NOT EXISTS guard plus
--    ON CONFLICT makes this safe to re-run and safe against concurrent signup.
do $$
declare
  missing_before bigint;
begin
  select count(*) into missing_before
  from auth.users u
  where not exists (
    select 1
    from public.profiles p
    where p.id = u.id
  );

  raise notice 'SkillForge AI: % auth user(s) missing a profile before backfill', missing_before;
end;
$$;

insert into public.profiles (id, full_name, email)
select
  u.id,
  nullif(u.raw_user_meta_data ->> 'full_name', ''),
  u.email
from auth.users u
where not exists (
  select 1
  from public.profiles p
  where p.id = u.id
)
on conflict (id) do nothing;

do $$
declare
  missing_after bigint;
begin
  select count(*) into missing_after
  from auth.users u
  where not exists (
    select 1
    from public.profiles p
    where p.id = u.id
  );

  raise notice 'SkillForge AI: % auth user(s) still missing a profile after backfill', missing_after;
end;
$$;

-- 5. Defense in depth: RLS stays enabled and the existing policies remain.
--    No INSERT policy is added; profile creation remains server-side only.
alter table public.profiles enable row level security;

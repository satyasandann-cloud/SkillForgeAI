-- SkillForge AI — ensure every auth user has a public.profiles row.
--
-- Why this migration exists:
--   public.profiles has RLS enabled and intentionally has NO insert policy.
--   The only supported way to create a profile is the SECURITY DEFINER
--   trigger on auth.users. If that trigger/function is absent from the
--   deployed database (e.g. the historical migration was never applied),
--   signup still creates the auth.users row but no profiles row, and the
--   Profile page can only update — never insert.
--
-- This migration is idempotent and safe to re-run:
--   * (re)creates the trigger function with a hardened search_path
--   * (re)creates the auth.users trigger
--   * backfills profiles for existing auth users that are missing one
--   * never modifies existing profile data, the table structure, or RLS policies

-- 1. Hardened SECURITY DEFINER trigger function.
--    - search_path = '' prevents search_path hijacking.
--    - every object is schema-qualified.
--    - runs as the function owner (postgres), which bypasses RLS, so the
--      client never needs an INSERT policy on public.profiles.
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

-- The trigger function must only be invoked by the trigger itself.
-- Remove the default PUBLIC execute grant and any client-role grants so it
-- cannot be called through PostgREST by anon/authenticated users.
revoke all on function public.handle_new_user() from public;
revoke all on function public.handle_new_user() from anon;
revoke all on function public.handle_new_user() from authenticated;

-- Make the SECURITY DEFINER privilege context deterministic.
-- Requires running as postgres (the default for Supabase migrations and the
-- SQL editor).
alter function public.handle_new_user() owner to postgres;

-- 2. (Re)create the trigger on auth.users.
drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- 3. Backfill: create profiles for existing auth users that have none.
--    Existing rows are never touched, so all current profile data is
--    preserved. The NOT EXISTS guard plus ON CONFLICT makes this safe to
--    re-run and safe against a concurrent signup.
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

-- 4. Defense in depth: keep RLS enabled and keep the existing policies.
--    No INSERT policy is added; profile creation remains server-side only.
alter table public.profiles enable row level security;

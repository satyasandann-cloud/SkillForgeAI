-- Create profiles table for SkillForge AI
-- Linked to auth.users; one row per user.
-- Profile rows are created automatically by a trigger on auth.users,
-- which is required because email confirmation is enabled (no session
-- exists at signup time for a client-side INSERT).

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  email text,
  college text,
  course text,
  year text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Keep updated_at fresh on updates.
create or replace function public.handle_profiles_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_profiles_updated_at on public.profiles;

create trigger set_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.handle_profiles_updated_at();

-- Enable Row Level Security.
alter table public.profiles enable row level security;

-- Authenticated users can read/update only their own profile.
-- No INSERT policy: rows are created by the SECURITY DEFINER trigger
-- below, so direct client-side INSERTs are blocked.
drop policy if exists "Users can insert own profile" on public.profiles;

drop policy if exists "Users can select own profile" on public.profiles;
create policy "Users can select own profile"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Automatically create a profile whenever a new auth user is created.
-- SECURITY DEFINER + fixed search_path lets this run with elevated
-- privilege safely while bypassing RLS (the trigger, not the client,
-- owns the insert). ON CONFLICT makes re-runs / retries safe.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    new.email
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

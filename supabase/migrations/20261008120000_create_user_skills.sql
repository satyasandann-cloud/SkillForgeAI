-- Create user_skills table for SkillForge AI
-- One row per forged skill per user.
-- Existing users get zero rows by default (no backfill).

create extension if not exists "pgcrypto";

create table if not exists public.user_skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  skill text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, skill)
);

-- Keep updated_at fresh on updates (mirrors profiles implementation).
create or replace function public.handle_user_skills_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_user_skills_updated_at on public.user_skills;

create trigger set_user_skills_updated_at
  before update on public.user_skills
  for each row
  execute function public.handle_user_skills_updated_at();

-- Enable Row Level Security.
alter table public.user_skills enable row level security;

-- Authenticated users can manage only their own skills.
drop policy if exists "Users can select own skills" on public.user_skills;
create policy "Users can select own skills"
  on public.user_skills for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own skills" on public.user_skills;
create policy "Users can insert own skills"
  on public.user_skills for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own skills" on public.user_skills;
create policy "Users can update own skills"
  on public.user_skills for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own skills" on public.user_skills;
create policy "Users can delete own skills"
  on public.user_skills for delete
  to authenticated
  using (auth.uid() = user_id);

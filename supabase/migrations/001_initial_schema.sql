-- CodeFlow AI: Initial PostgreSQL Schema & Row Level Security (RLS)
-- Run this script in your Supabase Dashboard -> SQL Editor.

-- 1. Student Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Saved Code Analyses
create table if not exists public.analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  language text not null check (language in ('c', 'cpp', 'python', 'java')),
  source_code text not null,
  stdin text not null default '',
  code_hash text,
  execution jsonb,
  algorithm jsonb not null default '[]'::jsonb,
  flowchart jsonb,
  dry_run jsonb,
  explanation jsonb,
  logical_errors jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_analyses_user_created
  on public.analyses (user_id, created_at desc);

create index if not exists idx_analyses_user_hash
  on public.analyses (user_id, code_hash);

alter table public.analyses enable row level security;

create policy "Students can view own analyses"
  on public.analyses for select
  using (auth.uid() = user_id);

create policy "Students can insert own analyses"
  on public.analyses for insert
  with check (auth.uid() = user_id);

create policy "Students can update own analyses"
  on public.analyses for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Students can delete own analyses"
  on public.analyses for delete
  using (auth.uid() = user_id);

-- Auto-update updated_at timestamp
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_analyses_updated_at on public.analyses;
create trigger trg_analyses_updated_at
  before update on public.analyses
  for each row execute function public.set_updated_at();

-- 3. Table-level permissions for authenticated students (RLS still enforces row ownership)
grant usage on schema public to anon, authenticated;
grant select, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.analyses to authenticated;

-- Recall: one row per user holding their progress (sessions, palaces, settings).
-- Run this once in your Supabase project: Dashboard → SQL Editor → New query → paste → Run.
--
-- Passwords never touch this table: Supabase Auth stores them (hashed) in its own schema.

create table if not exists public.user_data (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  username   text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Row Level Security: each signed-in user can see and change only their own row.
alter table public.user_data enable row level security;

drop policy if exists "read own data" on public.user_data;
create policy "read own data" on public.user_data
  for select using (auth.uid() = user_id);

drop policy if exists "insert own data" on public.user_data;
create policy "insert own data" on public.user_data
  for insert with check (auth.uid() = user_id);

drop policy if exists "update own data" on public.user_data;
create policy "update own data" on public.user_data
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Newer Supabase projects don't grant table access automatically. Signed-in users only.
grant select, insert, update, delete on public.user_data to authenticated;

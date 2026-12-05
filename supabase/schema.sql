-- Run this script in Supabase SQL Editor.
create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vehicle_number text not null,
  created_at timestamptz not null default now(),
  unique(user_id, vehicle_number)
);
create table if not exists public.route_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  entry_date date not null,
  route_name text not null,
  driver text not null,
  route_boy text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists route_entries_user_date_idx on public.route_entries(user_id, entry_date desc);
alter table public.vehicles enable row level security;
alter table public.route_entries enable row level security;
create policy "Users manage their own vehicles" on public.vehicles for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage their own route entries" on public.route_entries for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

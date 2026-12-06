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

create index if not exists route_entries_user_date_idx
  on public.route_entries(user_id, entry_date desc);

alter table public.vehicles enable row level security;
alter table public.route_entries enable row level security;

-- All authenticated staff share one fleet and its route records.
drop policy if exists "Users manage their own vehicles" on public.vehicles;
drop policy if exists "Users manage their own route entries" on public.route_entries;
drop policy if exists "Authenticated staff share vehicles" on public.vehicles;
drop policy if exists "Authenticated staff share route entries" on public.route_entries;

create policy "Authenticated staff share vehicles"
  on public.vehicles for all to authenticated
  using (true)
  with check (true);

create policy "Authenticated staff share route entries"
  on public.route_entries for all to authenticated
  using (true)
  with check (true);

-- Vehicle numbers are unique across the whole shared fleet.
create unique index if not exists vehicles_number_global_idx
  on public.vehicles (upper(vehicle_number));

-- Run daily at 02:15 UTC; keep the most recent year of route entries.
create extension if not exists pg_cron with schema extensions;

select cron.unschedule(jobid)
from cron.job
where jobname = 'akp-delete-expired-route-entries';

select cron.schedule(
  'akp-delete-expired-route-entries',
  '15 2 * * *',
  $job$
    delete from public.route_entries
    where entry_date < current_date - interval '1 year';
  $job$
);

-- Fix "permission denied for table vehicles" for signed-in staff.
-- Run this in the Supabase SQL Editor for the existing project.

grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.vehicles to authenticated;
grant select, insert, update, delete on table public.route_entries to authenticated;

-- Keep row-level security enabled; these policies allow signed-in staff
-- to share the fleet and route records.
alter table public.vehicles enable row level security;
alter table public.route_entries enable row level security;

drop policy if exists "Authenticated staff share vehicles" on public.vehicles;
create policy "Authenticated staff share vehicles"
  on public.vehicles for all to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated staff share route entries" on public.route_entries;
create policy "Authenticated staff share route entries"
  on public.route_entries for all to authenticated
  using (true)
  with check (true);

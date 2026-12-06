-- AKP Log Book: staff approval and administrator setup
-- Run this entire file in Supabase SQL Editor after the website code deploys.

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  role text not null default 'staff' check (role in ('admin','staff')),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where user_id = auth.uid() and role = 'admin' and status = 'approved'
  );
$$;

create or replace function public.is_approved_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where user_id = auth.uid() and status = 'approved'
  );
$$;

drop policy if exists "Read own profile or admin reads all" on public.profiles;
drop policy if exists "New staff create own pending profile" on public.profiles;
drop policy if exists "Admin updates profiles" on public.profiles;
create policy "Read own profile or admin reads all"
  on public.profiles for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy "New staff create own pending profile"
  on public.profiles for insert to authenticated
  with check (user_id = auth.uid() and role = 'staff' and status = 'pending');
create policy "Admin updates profiles"
  on public.profiles for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant usage on schema public to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_approved_user() to authenticated;


-- Automatically create a pending profile for every new Auth account, including
-- accounts that need email confirmation before the user receives a session.
create or replace function public.handle_new_staff_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $
begin
  insert into public.profiles (user_id, username, role, status)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'username',''), split_part(new.email,'@',1)),
    'staff',
    'pending'
  )
  on conflict (user_id) do nothing;
  return new;
end;
$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
  after insert on auth.users
  for each row execute procedure public.handle_new_staff_profile();


-- Existing accounts are treated as already-approved staff so current users are not locked out.
insert into public.profiles (user_id, username, role, status)
select
  u.id,
  coalesce(nullif(u.raw_user_meta_data->>'username',''), split_part(u.email,'@',1)),
  'staff',
  'approved'
from auth.users u
on conflict (user_id) do nothing;

-- Replace the old "all authenticated users" policies with approval-aware policies.
drop policy if exists "Authenticated staff share vehicles" on public.vehicles;
drop policy if exists "Authenticated staff share route entries" on public.route_entries;
drop policy if exists "Approved staff share vehicles" on public.vehicles;
drop policy if exists "Approved staff share route entries" on public.route_entries;

create policy "Approved staff share vehicles"
  on public.vehicles for all to authenticated
  using (public.is_approved_user())
  with check (public.is_approved_user() and user_id = auth.uid());

create policy "Approved staff share route entries"
  on public.route_entries for all to authenticated
  using (public.is_approved_user())
  with check (public.is_approved_user() and user_id = auth.uid());

-- Promote the pre-created administrator Auth user.
-- Create this user first in Supabase Authentication > Users:
-- email: mohammed123@staff.seetharoadlines.com
-- Then this statement creates/updates the admin profile.
insert into public.profiles (user_id, username, role, status)
select id, 'Mohammed@123', 'admin', 'approved'
from auth.users
where lower(email) = 'mohammed123@staff.seetharoadlines.com'
on conflict (user_id) do update
set username = excluded.username, role = 'admin', status = 'approved';


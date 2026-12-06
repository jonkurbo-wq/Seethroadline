-- Run this ONCE in Supabase SQL Editor to start the shared fleet from scratch.
-- This permanently deletes every route entry and every vehicle for all staff.
-- It does not delete staff login accounts.
begin;
delete from public.route_entries;
delete from public.vehicles;
commit;

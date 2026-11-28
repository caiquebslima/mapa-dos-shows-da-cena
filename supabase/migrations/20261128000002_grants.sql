-- Explicit table and function privileges. The earlier migrations relied on Supabase's default
-- privileges (every role on every new table); newer cloud projects don't grant those, so the cloud
-- had the tables but visitors could read nothing ("permission denied for table bands").
-- Privileges say which commands a role may run; RLS (20261127000002_rls.sql) still decides which rows.
-- Every new table or function needs its grants in its own migration.

-- Visitors (anon key): read the public tables. RLS shows approved rows only.
grant select on public.venues, public.venue_aliases, public.bands, public.band_aliases,
  public.events, public.event_bands to anon;

-- Signed-in users: read like visitors, and write the admin tables. RLS only lets admins
-- (public.is_admin()) write, so a non-admin Google account can't change anything.
grant select, insert, update, delete on public.venues, public.venue_aliases, public.bands,
  public.band_aliases, public.events, public.event_bands, public.unmatched_venues to authenticated;
grant select on public.admins to authenticated;

-- Server code with the secret key (submissions, imports, seed): bypasses RLS, needs privileges.
-- The only role that touches submission_log and dev_settings.
grant select, insert, update, delete on all tables in schema public to service_role;

-- Functions. is_admin and f_unaccent run inside RLS policies and generated columns;
-- search_bands is the public band search; replace_aliases runs as the signed-in admin (RLS applies).
grant execute on function public.is_admin() to anon, authenticated, service_role;
grant execute on function public.f_unaccent(text) to anon, authenticated, service_role;
grant execute on function public.search_bands(text) to anon, authenticated, service_role;
grant execute on function public.replace_aliases(text, uuid, text[]) to authenticated, service_role;
-- Server-only lookups and the import (already revoked from public, anon and authenticated).
grant execute on function public.band_id_by_name(text) to service_role;
grant execute on function public.venue_id_by_name(text) to service_role;
grant execute on function public.import_event(uuid, timestamptz, text, numeric, numeric, boolean,
  boolean, text, jsonb, uuid[]) to service_role;

-- Corrections visitors suggest on a band page (name spelling, Instagram, Spotify, start year).
-- They wait here until an admin approves (the change is applied to the band) or rejects them.
create table public.band_suggestions (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bands (id) on delete cascade,
  field text not null check (field in ('name', 'instagram', 'spotify', 'founded_year')),
  value text not null check (char_length(value) between 1 and 2000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_by text,
  reviewed_at timestamptz
);
create index band_suggestions_pending on public.band_suggestions (band_id) where status = 'pending';

-- The public form inserts through the server (service role, after captcha and rate limit);
-- only admins read and review them.
alter table public.band_suggestions enable row level security;
create policy "admins manage band suggestions" on public.band_suggestions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Grants (see 20261128000002_grants.sql). No anon access at all.
grant select, update, delete on public.band_suggestions to authenticated;
grant select, insert, update, delete on public.band_suggestions to service_role;

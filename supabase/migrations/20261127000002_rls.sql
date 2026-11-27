-- Access rules: the public reads approved rows only; admins (emails in public.admins) can do everything.

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admins a where a.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
$$;

alter table public.venues enable row level security;
alter table public.venue_aliases enable row level security;
alter table public.bands enable row level security;
alter table public.band_aliases enable row level security;
alter table public.events enable row level security;
alter table public.event_bands enable row level security;
alter table public.unmatched_venues enable row level security;
alter table public.admins enable row level security;

create policy "read approved venues" on public.venues for select to anon, authenticated
  using (status = 'approved' or public.is_admin());
create policy "admins manage venues" on public.venues for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "read aliases of approved venues" on public.venue_aliases for select to anon, authenticated
  using (exists (select 1 from public.venues v where v.id = venue_id and v.status = 'approved') or public.is_admin());
create policy "admins manage venue aliases" on public.venue_aliases for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "read approved bands" on public.bands for select to anon, authenticated
  using (status = 'approved' or public.is_admin());
create policy "admins manage bands" on public.bands for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "read aliases of approved bands" on public.band_aliases for select to anon, authenticated
  using (exists (select 1 from public.bands b where b.id = band_id and b.status = 'approved') or public.is_admin());
create policy "admins manage band aliases" on public.band_aliases for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "read approved events" on public.events for select to anon, authenticated
  using (review_status = 'approved' or public.is_admin());
create policy "admins manage events" on public.events for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "read lineups of approved events" on public.event_bands for select to anon, authenticated
  using (exists (select 1 from public.events e where e.id = event_id and e.review_status = 'approved') or public.is_admin());
create policy "admins manage lineups" on public.event_bands for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "admins read unmatched venues" on public.unmatched_venues for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "admins read admins" on public.admins for select to authenticated
  using (public.is_admin());

-- Accent- and case-insensitive band search over names and aliases (approved bands only, via RLS).
create or replace function public.search_bands(q text)
returns setof public.bands
language sql
stable
set search_path = ''
as $$
  select b.* from public.bands b
  where b.status = 'approved'
    and (
      b.search_name like '%' || lower(public.f_unaccent(q)) || '%'
      or exists (
        select 1 from public.band_aliases a
        where a.band_id = b.id and a.alias_key like '%' || lower(public.f_unaccent(q)) || '%'
      )
    )
  order by b.name
  limit 20
$$;

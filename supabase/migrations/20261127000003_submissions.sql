-- Rate limiting for the public form, plus name lookups used to avoid duplicate bands/venues.

create table public.submission_log (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  created_at timestamptz not null default now()
);
create index submission_log_ip_time on public.submission_log (ip_hash, created_at);
-- RLS on with no policies: only the service role (server actions) can touch it.
alter table public.submission_log enable row level security;

-- Same normalization as search_name: accent- and case-insensitive. Rejected rows don't count.
create or replace function public.band_id_by_name(n text)
returns uuid
language sql
stable
set search_path = ''
as $$
  select b.id from public.bands b
  where b.status <> 'rejected'
    and (b.search_name = lower(public.f_unaccent(normalize(btrim(n), nfc)))
      or exists (select 1 from public.band_aliases a where a.band_id = b.id
                 and a.alias_key = lower(public.f_unaccent(normalize(btrim(n), nfc)))))
  order by (b.status = 'approved') desc
  limit 1
$$;

create or replace function public.venue_id_by_name(n text)
returns uuid
language sql
stable
set search_path = ''
as $$
  select v.id from public.venues v
  where v.status <> 'rejected'
    and (v.search_name = lower(public.f_unaccent(normalize(btrim(n), nfc)))
      or exists (select 1 from public.venue_aliases a where a.venue_id = v.id
                 and a.alias_key = lower(public.f_unaccent(normalize(btrim(n), nfc)))))
  order by (v.status = 'approved') desc
  limit 1
$$;

-- They can reveal pending names, so only the server (service role) may call them.
revoke execute on function public.band_id_by_name(text) from public, anon, authenticated;
revoke execute on function public.venue_id_by_name(text) from public, anon, authenticated;

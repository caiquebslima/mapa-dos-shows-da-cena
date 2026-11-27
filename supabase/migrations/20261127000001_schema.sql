-- Core schema. See docs/spec.md §7.2 and docs/architecture.md.

create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- unaccent() is only STABLE; generated columns and indexes need an IMMUTABLE wrapper.
create or replace function public.f_unaccent(text)
returns text
language sql
immutable
parallel safe
strict
set search_path = ''
as $$ select extensions.unaccent('extensions.unaccent'::regdictionary, $1) $$;

create table public.venues (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  neighborhood text,
  region text,
  city text,
  state text not null default 'SP',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  map_x numeric(5, 2) check (map_x between 0 and 100),
  map_y numeric(5, 2) check (map_y between 0 and 100),
  lat double precision,
  lng double precision,
  instagram text,
  website text,
  address text,
  created_at timestamptz not null default now(),
  search_name text generated always as (lower(public.f_unaccent(name))) stored
);
create index venues_search_name_trgm on public.venues using gin (search_name extensions.gin_trgm_ops);

create table public.venue_aliases (
  alias text not null,
  venue_id uuid not null references public.venues (id) on delete cascade,
  alias_key text generated always as (lower(public.f_unaccent(alias))) stored,
  primary key (alias_key)
);

create table public.bands (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  founded_year int check (founded_year between 1900 and 2100),
  instagram text,
  listen_url text,
  spotify_id text,
  lastfm_url text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  search_name text generated always as (lower(public.f_unaccent(name))) stored
);
create index bands_search_name_trgm on public.bands using gin (search_name extensions.gin_trgm_ops);

create table public.band_aliases (
  alias text not null,
  band_id uuid not null references public.bands (id) on delete cascade,
  alias_key text generated always as (lower(public.f_unaccent(alias))) stored,
  primary key (alias_key)
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues (id) on delete restrict,
  starts_at timestamptz not null,
  title text,
  price_min numeric(8, 2) check (price_min >= 0),
  price_max numeric(8, 2) check (price_max >= 0),
  is_free boolean not null default false,
  ticket_url text,
  canceled_at timestamptz,
  review_status text not null default 'pending' check (review_status in ('pending', 'approved', 'rejected')),
  source text not null check (source in ('sheet', 'submission', 'admin')),
  source_ref text,
  raw jsonb,
  submitted_at timestamptz not null default now(),
  reviewed_by text,
  reviewed_at timestamptz,
  check (price_min is null or price_max is null or price_min <= price_max),
  unique (source, source_ref)
);
create index events_starts_at on public.events (starts_at);
create index events_venue on public.events (venue_id);

create table public.event_bands (
  event_id uuid not null references public.events (id) on delete cascade,
  band_id uuid not null references public.bands (id) on delete restrict,
  position int not null check (position >= 0),
  primary key (event_id, band_id)
);
create index event_bands_band on public.event_bands (band_id);

-- Spec: max 20 bands per event.
create or replace function public.event_bands_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.event_bands where event_id = new.event_id) >= 20 then
    raise exception 'Máximo de 20 bandas por show';
  end if;
  return new;
end $$;
create trigger event_bands_limit before insert on public.event_bands
  for each row execute function public.event_bands_limit();

create table public.unmatched_venues (
  name text primary key,
  first_seen timestamptz not null default now(),
  sample_event jsonb
);

create table public.admins (
  email text primary key check (email = lower(email)),
  added_at timestamptz not null default now()
);

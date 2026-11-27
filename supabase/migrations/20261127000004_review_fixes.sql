-- Fixes from the final review.

-- 1) Admin = allowlisted email AND signed in with Google. Password sign-ins count only when the
--    local-only flag below is set (tests/dev); production never has that row.
create table public.dev_settings (
  key text primary key,
  value text not null
);
alter table public.dev_settings enable row level security; -- no policies: service role only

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
  and (
    coalesce(auth.jwt() -> 'app_metadata' ->> 'provider', '') = 'google'
    or exists (select 1 from public.dev_settings s where s.key = 'allow_password_admins' and s.value = 'true')
  )
$$;

-- 2) Replace a band's or venue's aliases in one transaction: a collision leaves the old ones intact.
--    security invoker: RLS (admins only) still applies.
create or replace function public.replace_aliases(p_kind text, p_id uuid, p_aliases text[])
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_kind = 'band' then
    delete from public.band_aliases where band_id = p_id;
    insert into public.band_aliases (alias, band_id) select a, p_id from unnest(p_aliases) a;
  elsif p_kind = 'venue' then
    delete from public.venue_aliases where venue_id = p_id;
    insert into public.venue_aliases (alias, venue_id) select a, p_id from unnest(p_aliases) a;
  else
    raise exception 'unknown kind %', p_kind;
  end if;
end $$;

-- 3) Import one spreadsheet row atomically: upsert the show and replace its lineup together.
--    Re-imports keep the existing review_status (a show the admin rejected stays rejected).
create or replace function public.import_event(
  p_venue_id uuid, p_starts_at timestamptz, p_ticket_url text, p_price_min numeric, p_price_max numeric,
  p_is_free boolean, p_canceled boolean, p_source_ref text, p_raw jsonb, p_band_ids uuid[]
)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
  v_inserted boolean;
begin
  insert into public.events (venue_id, starts_at, ticket_url, price_min, price_max, is_free, canceled_at,
                             review_status, source, source_ref, raw)
  values (p_venue_id, p_starts_at, p_ticket_url, p_price_min, p_price_max, p_is_free,
          case when p_canceled then now() end, 'approved', 'admin', p_source_ref, p_raw)
  on conflict (source, source_ref) do update set
    venue_id = excluded.venue_id, starts_at = excluded.starts_at, ticket_url = excluded.ticket_url,
    price_min = excluded.price_min, price_max = excluded.price_max, is_free = excluded.is_free,
    canceled_at = case when p_canceled then coalesce(public.events.canceled_at, now()) end,
    raw = excluded.raw
  returning id, (xmax = 0) into v_id, v_inserted;

  delete from public.event_bands where event_id = v_id;
  insert into public.event_bands (event_id, band_id, position)
    select v_id, b, (o - 1)::int from unnest(p_band_ids) with ordinality as t(b, o);
  return case when v_inserted then 'created' else 'updated' end;
end $$;
revoke execute on function public.import_event(uuid, timestamptz, text, numeric, numeric, boolean, boolean, text, jsonb, uuid[]) from public, anon, authenticated;

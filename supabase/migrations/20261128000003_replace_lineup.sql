-- Replace a show's lineup in one transaction (admin lineup editor): a failure leaves the old lineup.
-- security invoker: RLS ("admins manage lineups") still decides who may do it. Positions follow the
-- array order (0 = headliner); the 20-band trigger still applies to the inserts.
create or replace function public.replace_lineup(p_event_id uuid, p_band_ids uuid[])
returns void
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(array_length(p_band_ids, 1), 0) = 0 then
    raise exception 'Escolha pelo menos uma banda';
  end if;
  delete from public.event_bands where event_id = p_event_id;
  insert into public.event_bands (event_id, band_id, position)
  select p_event_id, b, (n - 1)::int from unnest(p_band_ids) with ordinality as t(b, n);
end $$;

-- Grants (see 20261128000002_grants.sql): only signed-in users (RLS limits it to admins) and the server.
revoke execute on function public.replace_lineup(uuid, uuid[]) from public, anon;
grant execute on function public.replace_lineup(uuid, uuid[]) to authenticated, service_role;

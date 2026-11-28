-- Band corrections become free text: visitors tick what's wrong (any of the topics below) and write
-- what's right in their own words (links, a Google Maps place…). An admin applies them by hand.
-- Old rows keep their single `field`; new ones leave it empty and list `fields`.
alter table public.band_suggestions alter column field drop not null;
alter table public.band_suggestions
  add column fields text[] not null default '{}'
    check (fields <@ array['name', 'instagram', 'spotify', 'founded_year', 'other']::text[]),
  add constraint band_suggestions_has_topic check (field is not null or cardinality(fields) > 0);
-- No new table or function, so no new grants (see 20261128000004).

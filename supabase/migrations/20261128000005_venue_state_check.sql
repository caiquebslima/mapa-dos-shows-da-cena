-- A venue's state picks its map: only the states the site has a map for (src/lib/states.ts).
-- Adding a state: build its map, add it there, and widen this check in a new migration.
-- No new table or function, so no grants needed.
alter table public.venues
  add constraint venues_state_check check (state in ('SP', 'RJ', 'PR'));

-- Links are rendered as <a href>, so the database itself only accepts http(s) URLs up to 2000 characters.
-- The app already cleans every link (cleanUrl); this also covers writes that skip the app (scripts,
-- the dashboard, direct API calls). NULL is allowed: no link.

alter table public.venues
  add constraint venues_instagram_http check (instagram ~* '^https?://' and char_length(instagram) <= 2000),
  add constraint venues_website_http check (website ~* '^https?://' and char_length(website) <= 2000);

alter table public.bands
  add constraint bands_instagram_http check (instagram ~* '^https?://' and char_length(instagram) <= 2000),
  add constraint bands_listen_url_http check (listen_url ~* '^https?://' and char_length(listen_url) <= 2000),
  add constraint bands_lastfm_url_http check (lastfm_url ~* '^https?://' and char_length(lastfm_url) <= 2000);

alter table public.events
  add constraint events_ticket_url_http check (ticket_url ~* '^https?://' and char_length(ticket_url) <= 2000);

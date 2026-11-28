# Architecture

## Pieces

```
 visitor's phone/browser
        │  static HTML + small JS (map, panel, agenda, theme)
        ▼
 Vercel (Next.js 16 App Router)
   ├─ public pages: prerendered, data cached for 24h ("use cache", tag "content")
   ├─ server actions: submission form, admin actions
   ├─ /api/cron/daily  ◄── Vercel Cron, 00:05 São Paulo → revalidate everything
   ├─ /api/revalidate  ◄── scripts (event import, venue placement, copy-shows)
   └─ Vercel Web Analytics (cookieless page views)
        │  supabase-js (anon key for reads, service role for submissions)
        ▼
 Supabase
   ├─ Postgres + RLS (public sees approved rows only)
   └─ Auth: Google login, admins allowlisted in the `admins` table

 the owner's machine: ./deploy.sh (checks → migrations → push main) and the data scripts
```

No scheduled job fetches events (decision 29); shows come from the form, the admin and CSV imports.

## Data model

`venues`, `bands`, `events` and `event_bands` (an event has 1–20 bands, ordered). Plus `venue_aliases`, `band_aliases`, `unmatched_venues`, `admins`, `submission_log` (hashed IPs for the rate limit, kept 24 h) and `band_suggestions` (visitors' corrections, reviewed by admins). The migrations in `supabase/migrations/` are the source of truth. Spec §7.2 explains the fields.

- Venues and bands have `status` (pending/approved/rejected). Events have `review_status`, which handles moderation.
- "Past" and "upcoming" are not stored. They come from `starts_at` versus now. Only `canceled_at` is stored.
- `search_name` columns hold the lowercase, accent-free name, so search ignores accents and case.
- A venue's `state` ("SP", "RJ", "PR") picks its map; `map_x`/`map_y` are % of that state's map, computed from `lat`/`lng` (pasted from Google Maps in the admin, or `data/venue-locations.json` through `scripts/place-venues.ts`).

## States and maps

Each state has a page with its map and agenda (`/sp`, `/rj`, `/pr`; `/` is São Paulo's) and a venue list (`/casas`, `/rj/casas`, `/pr/casas`). `src/lib/states.ts` lists the states and what each one has; `src/components/map/cities.ts` holds each map's size, projection and capital. The maps are built from IBGE shapefiles by `scripts/build-state-map.mjs` into `src/components/map/states/<uf>/` (meta for the browser, geometry for the server, the outer border for "Perto de mim") and `public/map/tiles/<uf>/` (far-away borders, loaded as you pan). Rio and Paraná draw only their capital (Rio also Niterói) for now.

Adding a state: build its map, add it to `src/lib/states.ts` and `MAPS`, and allow it in the venues' `state` check.

## Rendering and caching

- Public pages are prerendered. Their data functions use `"use cache"`, `cacheLife("daily")` (24h) and `cacheTag("content")`.
- `revalidateAll()` expires that tag. It runs:
  - after admin approvals and edits;
  - from the daily cron just after midnight in São Paulo, so the "Hoje"/"Amanhã" labels roll over;
  - from scripts that write data.
- Per-visitor state lives in the URL and is read on the client: `?venue=`, `?date=`, `?view=`. The theme choice lives in `localStorage`, applied by an inline script before paint. Pages never read cookies or headers, which keeps them static.

## Auth

The admin signs in with Google through Supabase Auth. That proves who they are. Being an admin means the account's email is in `admins`:

- `requireAdmin()` checks it on every admin page and action;
- RLS checks it again through `is_admin()`.

## Where things live

| Concern                                                                  | Path                                                             |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| Theme (CSS variables, toggle, pre-paint script)                          | `src/styles/theme.css`, `src/components/theme/`                  |
| States, their names and settings                                         | `src/lib/states.ts`                                              |
| Map art, pins, zoom and gestures                                         | `src/components/map/`                                            |
| State pages and venue lists                                              | `src/app/[uf]/`, `src/components/home/`, `src/app/casas/`        |
| Show pages and "Adicionar à agenda"                                      | `src/app/shows/`, `src/lib/calendar.ts`                          |
| Venue panel and show lists                                               | `src/components/venue/`                                          |
| Dates in São Paulo time                                                  | `src/lib/dates.ts`                                               |
| Name normalization, slugs, search keys                                   | `src/lib/text.ts`                                                |
| Public queries                                                           | `src/lib/db/queries.ts`                                          |
| Supabase clients                                                         | `src/lib/supabase/`                                              |
| Admin gate                                                               | `src/lib/auth/admin.ts`                                          |
| Submission validation, captcha, rate limit                               | `src/lib/submissions/`                                           |
| Admin review and edits                                                   | `src/lib/admin/`, `src/app/admin/`, `src/components/admin/`      |
| Seeds, import, sync                                                      | `scripts/`, `src/lib/seed/`, `src/lib/import/`, `src/lib/sheet/` |
| Deploy, map builds, venue placement, copy-shows, pulling production data | `deploy.sh`, `scripts/`                                          |

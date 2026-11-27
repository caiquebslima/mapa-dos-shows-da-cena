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
   └─ /api/revalidate  ◄── scripts (event import, optional sheet sync)
        │  supabase-js (anon key for reads, service role for submissions)
        ▼
 Supabase
   ├─ Postgres + RLS (public sees approved rows only)
   └─ Auth: Google login, admins allowlisted in the `admins` table

 optional: GitHub Action (daily) ── Polvo Manco sheet CSV ──► Supabase ──► /api/revalidate
```

## Data model

`venues`, `bands`, `events` and `event_bands` (an event has 1–20 bands, ordered). Plus `venue_aliases`, `band_aliases`, `unmatched_venues`, `admins` and `submission_log`. The migrations in `supabase/migrations/` are the source of truth. Spec §7.2 explains the fields.

- Venues and bands have `status` (pending/approved/rejected). Events have `review_status`, which handles moderation.
- "Past" and "upcoming" are not stored. They come from `starts_at` versus now. Only `canceled_at` is stored.
- `search_name` columns hold the lowercase, accent-free name, so search ignores accents and case.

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

| Concern                                         | Path                                                             |
| ----------------------------------------------- | ---------------------------------------------------------------- |
| Theme (CSS variables, toggle, pre-paint script) | `src/styles/theme.css`, `src/components/theme/`                  |
| Map art and pins                                | `src/components/map/`                                            |
| Venue panel and show lists                      | `src/components/venue/`                                          |
| Dates in São Paulo time                         | `src/lib/dates.ts`                                               |
| Name normalization, slugs, search keys          | `src/lib/text.ts`                                                |
| Public queries                                  | `src/lib/db/queries.ts`                                          |
| Supabase clients                                | `src/lib/supabase/`                                              |
| Admin gate                                      | `src/lib/auth/admin.ts`                                          |
| Submission validation, captcha, rate limit      | `src/lib/submissions/`                                           |
| Seeds, import, sync                             | `scripts/`, `src/lib/seed/`, `src/lib/import/`, `src/lib/sheet/` |

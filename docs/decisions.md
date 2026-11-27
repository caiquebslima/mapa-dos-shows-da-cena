# Decisions

Numbered log. Each entry has: date, decision, alternatives, trade-off, revisit when. Add a new entry whenever a choice is made that the spec or plan left open. Never rewrite an old entry; supersede it with a new one.

### 1. No separate backend (2026-11-27)

- **Decision:** Next.js server actions and route handlers plus Supabase (Postgres, Auth, RLS). Scripts run in GitHub Actions or locally.
- **Alternatives:** a separate API (NestJS, Go, Python).
- **Trade-off:** one deploy and one set of secrets, on free tiers. We give up an independent API for other clients.
- **Revisit when:** heavy scraping or flyer extraction outgrows server actions and Action minutes.

### 2. Hand-drawn SVG map, not a geographic map (2026-11-27)

- **Decision:** a custom SVG with pins placed by hand (`map_x`/`map_y` in percent).
- **Alternatives:** a map library with real tiles.
- **Trade-off:** fits the tone and is tiny on low-end phones. Each venue has to be placed by hand.
- **Revisit when:** the venue count makes manual placement painful.

### 3. Our own outline, west zone exaggerated (2026-11-27)

- **Decision:** we draw the outline ourselves. Zona Oeste is enlarged, and outlying cities are small and pulled close. The newsletter map is a reference only.
- **Alternatives:** trace the newsletter's map (needs permission); zoom or inset for dense areas.
- **Trade-off:** no zoom code and no rights issue. Distances are deliberately wrong.
- **Revisit when:** dots still overlap after adding venues.

### 4. UI SDK (beta) for interactive components (2026-11-27)

- **Decision:** `@ui-sdk/react` + `@ui-sdk/core`, pinned to an exact version.
- **Alternatives:** Radix, React Aria, hand-rolled components.
- **Trade-off:** unstyled behavior with ARIA built in, which suits a custom look. It's beta, so APIs may change.
- **Revisit when:** a breaking release lands, or a component fails on TalkBack or low-end Android.

### 5. Past/upcoming derived, only `canceled_at` stored (2026-11-27)

- **Decision:** status comes from `starts_at` versus now; cancellation is a timestamp.
- **Alternatives:** a stored status column flipped by a job.
- **Trade-off:** it can't drift and needs no job. Every query computes status.
- **Revisit when:** never likely.

### 6. Moderation is a separate `review_status` (2026-11-27)

- **Decision:** events have `review_status`; venues and bands have `status`.
- **Alternatives:** one combined status.
- **Trade-off:** a pending submission can also be past or canceled.
- **Revisit when:** never likely.

### 7. 24h cache, refreshed at midnight and on demand (2026-11-27)

- **Decision:** data is cached for 24h. A Vercel cron at 00:05 São Paulo time and every admin change expire it.
- **Alternatives:** short revalidation (1h); dynamic rendering.
- **Trade-off:** almost no DB load, and date labels stay correct. A change made outside the app (e.g. directly in the dashboard) waits until midnight.
- **Revisit when:** traffic or editing patterns change.

### 8. Theme: OS default, user toggle in `localStorage` (2026-11-27)

- **Decision:** the first visit follows `prefers-color-scheme`. The toggle saves the choice in `localStorage`, and an inline `<head>` script applies it before paint.
- **Alternatives:** a cookie read on the server; OS only, with no toggle.
- **Trade-off:** pages stay static with no flash. The choice is per browser.
- **Revisit when:** user accounts exist.

### 9. Per-visitor state in the URL, read on the client (2026-11-27)

- **Decision:** `?venue=`, `?date=`, `?view=` are read with `useSearchParams` inside `<Suspense>`.
- **Alternatives:** server-read `searchParams` (makes pages dynamic).
- **Trade-off:** static pages and shareable links. Filtering happens in the browser on preloaded data.
- **Revisit when:** the data per page grows too large to preload.

### 10. Google login plus an `admins` allowlist (2026-11-27)

- **Decision:** Supabase Auth with Google; admin = email in the `admins` table, checked in code and in RLS.
- **Alternatives:** email magic link; a role in JWT claims.
- **Trade-off:** no passwords to manage, and admins are added by inserting a row.
- **Revisit when:** many admins need different rights.

### 11. Open submissions with captcha and rate limit (2026-11-27)

- **Decision:** no public accounts. Cloudflare Turnstile plus 5 submissions per hour per hashed IP. Everything goes through approval.
- **Alternatives:** accounts for submitters.
- **Trade-off:** easy to submit, and spam is filtered at approval.
- **Revisit when:** spam overwhelms the queue.

### 12. Last.fm link entered by hand in v1 (2026-11-27)

- **Decision:** `lastfm_url` is a field on the admin band form.
- **Alternatives:** automatic candidate search through the Last.fm API.
- **Trade-off:** no API key or matching code in v1. It's manual work.
- **Revisit when:** popularity tags are built.

### 13. Genre (`Estilo`) not tracked (2026-11-27)

- **Decision:** the CSV's `Estilo` column is ignored.
- **Trade-off:** 91 free-text variants would need a taxonomy nobody asked for.
- **Revisit when:** filtering by genre is requested.

### 14. Sheet sync optional; polling, not push (2026-11-27)

- **Decision:** a daily GitHub Action reads the Polvo Manco CSV, only if they agree.
- **Alternatives:** an Apps Script push (needs the sheet owner).
- **Trade-off:** up to a day of delay. Only rows at our venues are kept.
- **Revisit when:** Polvo Manco answers.

### 15. Node 24, npm 11, exact versions (2026-11-27)

- **Decision:** `.nvmrc` = 24, `packageManager` = npm@11.19.1, `engine-strict` and `save-exact` in `.npmrc`. `@types/node` is on 24.x.
- **Trade-off:** reproducible installs. Upgrades are deliberate.
- **Revisit when:** Node 26 becomes LTS.

### 16. Next.js 16 Cache Components (2026-11-27)

- **Decision:** keep `cacheComponents: true` from the scaffold and use `"use cache"` / `cacheLife` / `cacheTag` instead of segment `revalidate` exports.
- **Alternatives:** turn Cache Components off and use route segment config.
- **Trade-off:** this is the framework's current model. The plan's `revalidate = 86400` lines are translated to it.
- **Revisit when:** never likely.

### 17. Fonts: Patrick Hand + Atkinson Hyperlegible (2026-11-27)

- **Decision:** Patrick Hand for titles and labels, Atkinson Hyperlegible for body text. Both come from Google Fonts via `next/font`, with latin and latin-ext subsets.
- **Trade-off:** Patrick Hand was checked to render ü ã ç é õ â; Atkinson is designed for legibility.
- **Revisit when:** the visual identity is redesigned.

### 18. No project skills or hooks in v1 (2026-11-27)

- **Decision:** `.claude/settings.json` only pre-allows the project's commands.
- **Trade-off:** less setup.
- **Revisit when:** a workflow repeats (e.g. placing venue dots), then add a project skill.

### 19. Real-proportion map from Caique's drawing (2026-11-27)

- **Decision:** the map is Caique's hand drawing of the 39 municipalities (assets/map-outline.png), traced into one SVG path per city by scripts/trace-map.mjs (potrace + pngjs, dev dependencies). It supersedes decisions 2–3 on the drawn shapes; pins still use % positions. Each city jiggles on its own with a CSS transform (a few frames per second), instead of swapping three jittered copies.
- **Alternatives:** the earlier drafted blobs with an exaggerated west zone.
- **Trade-off:** it's real geography, so the capital is small relative to the whole. The map renders at 2000px wide inside a scrollable viewport that opens centered on the capital; people drag to see other cities. Pin tap areas shrink to the gap to their nearest neighbor (24–44px). The SVG budget is now measured gzipped (< 15 KB) because the traced paths are ~39 KB raw.
- **Revisit when:** dragging feels clumsy on phones (add pinch-zoom), or names of the "?" areas are confirmed.

### 20. Enlarged capital, city labels, venues placed from their addresses (2026-11-27)
- **Decision:** scripts/warp-map.mjs fits lat/lng to the drawing (affine, from 14 municipality centroids; residuals ≤ 1.5 map units) and applies two smooth radial magnifiers: the capital (k 1.7) and the Pinheiros / Vila Madalena / Barra Funda hub (k 2.4). Both are monotonic, so borders stay shared and shapes don't fold. Venues get map positions from their geocoded address (OpenStreetMap Nominatim) through the same projection (src/lib/geo.ts, scripts/place-venues.ts), then dots closer than 30px are nudged apart (≤ ~30px off their true spot). City names sit behind the lines at a fixed 8px; the map renders at a fixed 3px per map unit.
- **Alternatives:** stronger single magnifier (squeezed the neighbors into slivers); placing dots by hand only.
- **Trade-off:** dots are near, not exactly at, their address in dense areas. Addresses and coordinates now live in data/venue-locations.json and the venues table.
- **Revisit when:** a new dense hub appears (add a magnifier), or the admin needs auto-placement from an address (reuse latLngToMap).

### 21. True proportions again; Peralta font (2026-11-27)
- **Decision:** the magnifiers from decision 20 are removed (Caique: the distortion didn't look good). Venues are still placed from their addresses and nudged apart when closer than 30px. Peralta replaces Patrick Hand and Atkinson Hyperlegible everywhere (supersedes decision 17).
- **Trade-off:** dense areas (Pinheiros) need bigger nudges (up to ~50px from the true spot). Peralta is wide and decorative, so small text is less legible than with Atkinson; check event details on low-end phones.
- **Revisit when:** many more venues are placed in the same area, or legibility complaints come up.

### 22. Roboto (2026-11-27)
- **Decision:** Roboto (400 and 700) replaces Peralta everywhere (Caique: Peralta didn't work). Supersedes the font part of decision 21.
- **Trade-off:** plain and very legible; the hand-drawn feel now comes only from the map lines.

### 23. shadcn/ui + Tailwind, notebook-doodle styling (2026-11-27)
- **Decision:** Tailwind v4 + shadcn/ui (Radix) replace the UI SDK pieces for the venue card, the mobile bottom sheet and the right drawer (both vaul, non-modal, so the map stays usable), the show list (small Cards), the header (Buttons) and the date picker (Popover + Calendar/react-day-picker, pt-BR). Time uses the native `<input type="time">` (phones show their own wheel picker). The doodle look is a few Tailwind utilities in globals.css: `doodle`/`doodle-alt` (uneven elliptical corners, pen-drawn outline), `pencil-shadow`, `scribble` (wavy underline). shadcn's color tokens are mapped onto our theme variables, so light/dark and the toggle keep working. Supersedes decision 4. The submission form followed (searchable venue list and band picker on Popover + Command, Select for regions, Label/Input), and UI SDK was removed.
- **Alternatives:** keep plain CSS and native inputs only (lighter, but no draggable sheet snap points).
- **Trade-off:** two styling systems coexist for now (Tailwind + src/styles/theme.css); more dependencies (radix-ui, vaul, react-day-picker, lucide-react).
- **Revisit when:** the remaining plain CSS in theme.css (admin, map, header) is moved to Tailwind.


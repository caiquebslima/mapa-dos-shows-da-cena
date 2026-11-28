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

### 24. Zone and neighborhood names inside the capital (2026-11-27)

- **Decision:** the capital, where almost every venue is, gets the five zone names and a few neighborhood names (src/components/map/landmarks.ts, placed from lat/lng through the venue projection). Neighborhood names show only at zoom ≥ 100%. Map labels are sized in screen px (city and neighborhood 11px, zone 15px bold), up from 8px. The "São Paulo" city label is dropped; the zones name the capital.
- **Alternatives:** drawing the official zone borders (they follow subprefecture lines we haven't traced); the Tietê and Pinheiros rivers as landmarks (tried and removed: Caique found they didn't make sense on the map); the magnifiers from decision 20.
- **Trade-off:** orientation without distorting proportions, but no lines inside the capital.
- **Revisit when:** Caique draws the zone borders by hand.

### 25. The whole state from the IBGE shapefile; borders drawn once (2026-11-28)

- **Decision:** the map covers all 645 municipalities of São Paulo state, built by scripts/build-state-map.mjs from the IBGE shapefile (SP_Municipios_2025, SIRGAS 2000 lat/lng). It reads the .shp/.dbf directly (no dependency) and projects them linearly at the previous scale (377 map units per degree of latitude, longitude scaled by cos 23.55°). Borders shared by two cities are found from the quantized polygons and kept as one arc each, so no line is drawn twice. Arcs are simplified (Douglas–Peucker, 0.35 map units near the capital, growing to 5 in the far interior) and smoothed once near the capital (Chaikin); arc ends never move. Output: map-meta.json (size, projection, capital; client-safe) and state-geometry.json (server only). Supersedes decisions 19–21 (Caique's traced drawing and its scripts, removed with their potrace/pngjs dev dependencies). Venues are placed with the same projection (scripts/place-venues.ts).
- **Motion:** only borders of cities with shows coming up "boil" (three jittered copies with fixed ends, swapped with `steps()`, as the spec first proposed); other borders are still and those cities' names are grey (`--faint-ink`). Active = a venue in that city (by name, `venues.city`) has a non-canceled show from today on.
- **Alternatives:** rasterizing the shapefile and tracing contours with OpenCV (the article's approach): lossy and needless, since the shapefile is already vector; topojson/mapshaper (new dependencies for what ~300 lines do).
- **Trade-off:** real geography everywhere and no doubled lines, but the hand-drawn feel now comes only from smoothing and the boil, not from Caique's pen. The inline SVG is ~58 KB gzipped (was < 15 KB) and the canvas is ~14000 px wide at the starting zoom.
- **Revisit when:** the interior is lazy-loaded (next step), or the map should look hand-drawn again (e.g. a pen-like stroke filter on static borders only).

### 26. Pins blue at rest, green when active (2026-11-28)

- **Decision:** resting pins use `--active` (blue), so they stand out from the ink borders they sit near. Selected or lit-up pins use a new `--selected` green (#15803d light, #22c55e dark), scale 1.7 and keep the ink ring, so the state never relies on color alone.
- **Trade-off:** blue and green can be close for some color-blind people; size and ring carry the difference.

### 27. Greater SP in the page, the rest of the state in tiles (2026-11-28)

- **Decision:** the page renders only the borders and names that touch Greater SP (a box around the capital), plus the borders and names of active cities anywhere in the state. Everything else is split by scripts/build-state-map.mjs into a 6×4 grid of JSON tiles in public/map/tiles (20 files, ~48 KB gzipped in all), which LazyTiles fetches when that part of the map comes within a screen of the view (IntersectionObserver on invisible tile rects; `?v=` busts the cache when the geometry changes). Tiles hold every non-core border; the page passes the ones it already draws (active cities) so they aren't drawn twice.
- **Why:** React Server Components send every server-rendered element twice, in the HTML and in the React payload, so a big inline SVG costs double. The inline map went from ~58 KB to ~18 KB gzipped; tiles travel once and are cached.
- **Alternatives:** an `<img>` per tile (can't follow the theme's CSS colors); dropping the Suspense fallback (still two copies, and no map until JavaScript runs).
- **Trade-off:** the interior appears a moment after you pan or zoom to it. Venues and their cities stay correct anywhere, because active cities are always in the page.
- **Revisit when:** many cities outside Greater SP become active (the inline part grows with them).

### 28. Hardening the public form and the responses before the first deploy (2026-11-28)

- **Decision:** public submissions store only validated fields (`raw` no longer keeps the captcha token or extra client fields) and never price (only admins set it, even if a crafted request sends one); links are capped at 2000 characters and dates must exist. The database enforces http(s) links of at most 2000 characters on every link column (migration 20261128000001), so writes that skip the app can't store a `javascript:` link. Every response carries `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `X-Frame-Options: DENY`, `nosniff`, a strict referrer policy and a Permissions-Policy.
- **Alternatives:** a full nonce-based CSP that also restricts scripts.
- **Trade-off:** a nonce CSP needs per-request rendering, which would break the 24h static cache; XSS protection relies on React's escaping, http(s)-only links and the JSON-LD `<` escape instead. `form-action` is left out because the Google login redirects from a server action.
- **Revisit when:** a page starts rendering user-provided HTML, or pages stop being static.

### 29. No scheduled event fetching for the first deploy (2026-11-28)

- **Decision:** the optional GitHub Actions sheet sync (plan Task 15, decision 14) is not built. Events come from the spreadsheet import (`npm run import:events`), public submissions and admin. Caique is looking for a better way to fetch events.
- **Trade-off:** no automatic source; new shows depend on imports and submissions.
- **Revisit when:** a better event source is chosen.

### 30. Explicit privileges in migrations (2026-11-28)

- **Decision:** migration 20261128000002 grants each API role only what it uses: `anon` reads the public tables, `authenticated` also writes the admin tables, `service_role` reads and writes everything; functions get execute per role. Row security still decides which rows.
- **Why:** the first Vercel build failed with "permission denied for table bands". Local Supabase gives every role every privilege on new tables, but the cloud project grants none, so the migrations had worked only locally.
- **Trade-off:** each new table or function needs its grants written in its migration (rule in CLAUDE.md); in exchange the visitor role can't even attempt writes, and server-only tables are unreachable from the browser key.
- **Revisit when:** never likely.

### 31. Show pages, agenda search and lineup editing (2026-11-28)

- **Decision:** every approved show has a page at `/shows/<id>` (lineup with each band's links, venue with address, Maps and "Ver no mapa", price and tickets, MusicEvent JSON-LD); every show card opens it, with the venue, band and ticket links inside the card layered above. The agenda has a search over venue, city, bands, title and the date as people type it (`4/12`, `04/12/2026`, `sexta`, `dezembro`, `hoje`); every typed word must start a word, so `4/12` doesn't match `14/12`. Admins can now edit a show's lineup (reorder, remove, add existing or new bands; new ones are created approved), replacing it in one transaction through `replace_lineup` (migration 20261128000003). Supersedes "venue and lineup are fixed after submission".
- **Trade-off:** show pages use the show's id in the URL (no readable slug), and the search runs in the browser over the agenda's preloaded shows.
- **Revisit when:** shows need readable URLs for sharing, or the agenda grows too large to filter in the browser.

### 32. Visitors suggest band corrections; full address line (2026-11-28)

- **Decision:** band pages have "Viu algo errado?" with buttons to suggest a name spelling, Instagram link, Spotify link or start year. Suggestions go into `band_suggestions` (migration 20261128000004: service role inserts, only admins read and review) through the same captcha and rate limit as show submissions (5 per hour per IP, shared). Links must be on instagram.com / open.spotify.com; years 1950 to now. Approving applies the value to the band (Spotify goes into `listen_url`, the "Ouvir" link). Venue addresses show as one line, "Rua Lopes Chaves, 391 - Barra Funda - São Paulo - SP", on the venue page, the show page and the map card; neighborhoods for the geocoded venues come from OpenStreetMap (reverse lookup of their coordinates), kept in data/venue-locations.json.
- **Alternatives:** applying suggestions directly (no review): fast, but anyone could rename a band.
- **Trade-off:** every correction waits for an admin. OpenStreetMap's neighborhood borders don't always match local usage (Mamãe bar was "Santa Cecília", set to "Barra Funda" by hand).
- **Revisit when:** suggestions pile up, or more fields need correcting (venues).

### 33. "Adicionar à agenda" picks Apple or Google by device (2026-11-28)

- **Decision:** the show page has an "Adicionar à agenda" button. iPhone, iPad and Mac get the show's `.ics` file (`/shows/<id>/agenda.ics`, opened by the system's "Add to Calendar"); Android gets a Google Calendar link with the event filled in; other devices get a menu with both. "Outras opções" always shows both, since the device is guessed from the browser's user agent. The guess runs in the browser after the page loads, so pages stay static and cached. Shows have no end time, so calendar events last 3 hours (`SHOW_HOURS`).
- **Alternatives:** two buttons for everyone (never wrong, more clutter); choosing on the server from the User-Agent header (makes every show page dynamic).
- **Trade-off:** the guess can be wrong (an iPhone user on Google Calendar), so the other option is one tap away; until the page loads, everyone sees the menu.
- **Revisit when:** shows get end times, or the button is wanted on the show cards too.

### 34. About page with credits, privacy and a public contact; 24-hour IP-hash retention (2026-11-28)

- **Decision:** `/sobre` credits the data sources (A Newsletter da Música, the "Nova cena BR - SP" sheet, IBGE, OpenStreetMap under ODbL, the community), says plainly what the site stores (no accounts, ads or analytics; theme in the browser; Turnstile; hashed IP for the rate limit; hosting logs) and gives the owner's email as the public contact. It's linked from a footer on every page except the map (where it sits at the end of the agenda drawer) and from a "Não pedimos nome nem e-mail" note under both public forms. Rate-limit entries older than 24 hours are deleted on each new submission, so no scheduled job is needed.
- **Alternatives:** a cron job to clear the log (another moving part for a table that only grows when someone submits); a contact form (needs its own captcha and storage).
- **Trade-off:** without submissions, old hashes stay until the next one arrives; they can't be reversed to an IP without the server secret. The contact email is public and may get spam.
- **Revisit when:** the site adds analytics, accounts or anything else the privacy section would need to mention.

### 35. "Perto de mim" centers the map on the visitor, only when tapped (2026-11-28)

- **Decision:** a "Perto de mim" button under the map's zoom buttons asks the browser for the visitor's (approximate) location and centers the map there: zoom 3 in Greater SP, 1 elsewhere in the state. Outside São Paulo state, refused or slower than 5 seconds, the map goes back to the capital with a short note. "Inside the state" is an even-odd ray test against the state's border (`state-outline.json`, the map's one-sided arcs, ~14 KB), loaded only on the first tap. The location never leaves the browser; `/sobre#privacidade` says so.
- **Alternatives:** asking on page load (the permission prompt before anyone sees the map; many people block it and browsers discourage location requests that don't come from a tap); a bounding box for the state (would accept parts of MG, PR and RJ).
- **Trade-off:** the map still opens on the capital for everyone; finding yourself takes a tap.
- **Revisit when:** most visitors come from outside the capital.

### 36. Rio de Janeiro and Paraná, one map per state, at /rj and /pr (2026-11-28)

- **Decision:** each state has its own map and page: `/sp`, `/rj`, `/pr`; `/` is São Paulo's (the site's first address, so old `/?venue=` and `/?view=agenda` links keep working; `/sp` points its canonical at `/`). The header's state select switches between them. Rio and Paraná's maps draw only their capital (Rio de Janeiro, Curitiba) until there are shows elsewhere: `scripts/build-state-map.mjs <shp> <uf> [--capital-only]` writes `src/components/map/states/<uf>/` and `public/map/tiles/<uf>/`. A venue's `state` column decides its map; its `map_x`/`map_y` are % of that state's map. Admins set it through the venue's "Região", which now also lists "Rio de Janeiro (RJ)" and "Curitiba (PR)". A band page shows the map of the state with most of its upcoming shows.
- **Alternatives:** one map with all three states (far apart, mostly empty land between them, and a much heavier page); the state in a query parameter (`/?uf=rj`; the user asked for `/rj`).
- **Trade-off:** the public form doesn't ask for a state, so a new venue submitted for Rio arrives as São Paulo's until an admin sets its region. "Perto de mim" on a capital-only map treats anywhere outside the capital as outside.
- **Revisit when:** a state gets shows outside its capital (rebuild its map without `--capital-only`), or more states join.

### 37. Venue positions come from pasted Google Maps coordinates (2026-11-28)

- **Decision:** the admin venue form has one required "Coordenadas" field, the "lat, lng" Google Maps copies; saving sets lat/lng and computes the dot (map_x/map_y) on the venue's state map. The click-to-place map on that page is gone. A venue can't be approved without coordinates. Supersedes placing dots by hand.
- **Why:** the placement map was heavy (the whole state's art in the admin) and imprecise; coordinates are exact and quick to copy.
- **Trade-off:** dots aren't nudged apart when two venues are very close (scripts/place-venues.ts still does that for data/venue-locations.json).
- **Revisit when:** close venues end up overlapping.

### 38. Vercel Web Analytics for page views (2026-11-28)

- **Decision:** `@vercel/analytics` (2.0.1, new runtime dependency), its `<Analytics />` in the root layout. It counts page views and sources without cookies; visitors are a daily-rotating hash, no IP or personal data stored. `/sobre#privacidade` says so (it used to say "no analytics"). The owner turns it on in Vercel (project → Analytics → Enable); until then the script loads and sends nothing that's kept.
- **Alternatives:** none (no numbers at all); Google Analytics (cookies, consent banner, a heavier script, data shared with Google); self-hosted Plausible/Umami (another service to run).
- **Trade-off:** one small script on every page (first-load JS stays well under the 150 KB budget); Hobby plan limits on events per month.
- **Revisit when:** the free monthly events run out, or more detail is needed (events like "Comprar ingresso" clicks).

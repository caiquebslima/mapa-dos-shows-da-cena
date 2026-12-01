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
- **Update (2026-11-28):** the buttons became one "Sugerir correção" button (like a wiki's edit link). Its form asks what's wrong and has a single text area, checked per field on the server: capped at 1,000 characters, stripped of control, zero-width and direction-override characters, names refused with `<`, `>` or links.
- **Update 2 (2026-11-28):** the form now takes any number of topics (Nome, Instagram, Spotify, Ano de início, Outra coisa) and one free text area ("mande links do Instagram e do Spotify, a localização no Google Maps…"). Free text can't be applied automatically, so approving a new suggestion marks it done after the admin changes the band in its form; older single-field suggestions still apply on approval. Migration 20261128000006 adds `band_suggestions.fields` and makes `field` optional. The text is plain: capped at 1,500 characters, invisible characters stripped, `<` and `>` refused, shown escaped and never as clickable links.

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

- **Decision:** each state has its own map and page: `/sp`, `/rj`, `/pr`; `/` is São Paulo's (the site's first address, so old `/?venue=` and `/?view=agenda` links keep working; `/sp` points its canonical at `/`). The header's state select switches between them. Rio and Paraná's maps draw only their capital (Rio de Janeiro, Curitiba) until there are shows elsewhere: `scripts/build-state-map.mjs <shp> <uf> [--capital-only]` writes `src/components/map/states/<uf>/` and `public/map/tiles/<uf>/`. A venue's `state` column decides its map; its `map_x`/`map_y` are % of that state's map. Admins set it through the venue's "Região", which now also lists "Rio de Janeiro (RJ)" and "Curitiba (PR)". A band page shows the map of the state with most of its upcoming shows (later removed: band pages have no map, see 44).
- **Alternatives:** one map with all three states (far apart, mostly empty land between them, and a much heavier page); the state in a query parameter (`/?uf=rj`; the user asked for `/rj`).
- **Trade-off:** the public form doesn't ask for a state, so a new venue submitted for Rio arrives as São Paulo's until an admin sets its region. "Perto de mim" on a capital-only map treats anywhere outside the capital as outside.
- **Revisit when:** a state gets shows outside its capital (rebuild its map without `--capital-only`), or more states join.
- **Update (2026-11-28):** the show form now asks a new venue's state (preselected from the map the visitor came from: "Enviar show" adds `?uf=`) and city, so the first trade-off is gone. Rio's map also draws Niterói (`alsoDraw` in the build script). Venue lists are per state too: `/casas` (São Paulo), `/rj/casas`, `/pr/casas`.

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

### 39. Deploying with ./deploy.sh; local and production data kept apart (2026-11-28)

- **Decision:** `./deploy.sh` (the owner runs it; it uses their GitHub and Supabase logins): repo checks → lint, types, unit tests → `supabase db push --remote` → optional `--place-venues` → fast-forward `main` and push (Vercel builds). Migrations go before the push so new code never meets an old database. Scripts write to `.env.local` (local Supabase) unless run with `ENV_FILE=.env.prod`, and print which database they're on. `scripts/copy-shows.ts` copies shows entered on localhost by mistake (with missing venues and bands, by slug) to production: dry run unless `--yes`, skips shows already there.
- **Trade-off:** deploying needs the owner at the keyboard; nothing deploys on its own.
- **Revisit when:** someone else deploys, or CI should run the database tests first.

### 40. Map gestures: pinch with a CSS transform, room to pan, small maps fit the screen (2026-11-28)

- **Decision:** two-finger pinch scales the canvas with a CSS transform while the fingers move and sets the real zoom when they lift (re-laying out the big map on every move stuttered on phones); `touch-action: pan-x pan-y` keeps the browser from zooming the page. The full-screen map has half a screen of empty space on every side (`padding: 50dvh 50vw`), so any spot, edges included, can be dragged to the middle; the zoom maths take that offset into account (`canvasOrigin`, `zoomScroll`'s `origin`). A map smaller than the screen opens zoomed to fill 90% of it (Curitiba on desktop).
- **Trade-off:** the zoom and centering code must always go through `canvasOrigin`; using raw scroll positions puts things off by the pan room.
- **Revisit when:** a map library replaces the hand-drawn SVG.

### 41. Dots where the venues are; neighborhood names from venues and a short list (2026-11-28)

- **Decision:** `scripts/place-venues.ts` keeps dots at their real projected positions and only pushes apart dots closer than 32 screen px at full zoom (8 px at zoom 1). Spacing them for zoom 1 used to push Vila Madalena venues into Butantã. Neighborhood names (zoomed in only) are each capital's venues' own neighborhoods, placed just above their dots, plus a short list of main neighborhoods per capital (`MAIN_NEIGHBORHOODS`), leaving out ones that would overlap. Zone names per capital; Rio has no Zona Leste. Dots with no upcoming show are grey.
- **Trade-off:** close venues sit almost on top of each other at low zoom; the main-neighborhood positions are approximate.
- **Revisit when:** labels collide as venues are added.

### 42. On phones, the agenda is a sheet and the venue box stands alone (2026-11-28)

- **Decision:** below 1024 px the agenda opens as a near full-page sheet from the bottom over a dimmed strip of the map (top 15%), with "Fechar" inside; desktop keeps the side drawer. The venue box opened from a dot has only a close icon (no "Voltar para a agenda") and "‹ ›" buttons that step through the venues in a nearest-first walk (`tour.ts`, wrapping at the ends).
- **Trade-off:** on phones the map can't be used while the agenda is open.
- **Revisit when:** people ask to see the map and the list at once on phones.

### 43. Show form details: 24-hour typed time, required marks, no region (2026-11-28)

- **Decision:** the time is a text field read by `typedTime` ("19" → 19:00, "1930" → 19:30, "19h30"), formatted after typing pauses (800 ms) or on blur, since `type="time"` shows AM/PM on 12-hour devices. The public form doesn't ask for a "Região" (admins set it); it asks a new venue's name, state, city, address and Instagram. Every form marks required fields with "*" and says so at the top; the fields carry `required`/`aria-required` for screen readers.
- **Revisit when:** submitters often get the time wrong.

### 44. Lists and navigation: per-state venue lists, no map on band pages, a loading bar (2026-11-28)

- **Decision:** `/casas` (and `/rj/casas`, `/pr/casas`) lists a state's venues A–Z with neighborhood, city and next show, searchable; the header's "Casas" follows the current state. Band pages dropped their map (the band's shows and links are what people look for). A thin bar along the top shows from a click on a link to another page until it renders (`NavProgress`), since a slow page otherwise looked like nothing happened.
- **Revisit when:** band pages need to show where the band plays at a glance again.

### 45. Deleting a closed venue deletes its shows (2026-11-28)

- **Decision:** "Excluir casa" (end of the venue's edit section, after a confirmation) deletes the venue, its shows and its aliases; bands stay. The database refuses to delete a venue with shows (`on delete restrict`), so the action deletes the shows first.
- **Alternatives:** hiding the venue (status `rejected`) and keeping its past shows on band pages.
- **Trade-off:** the venue's past shows disappear from band pages; not reversible.
- **Revisit when:** past shows of closed venues are worth keeping.

### 46. Link cleanup and the location permission (2026-11-28)

- **Decision:** every saved link drops tracking parameters (`fbclid`, `igshid`, `igsh`, `utm_*`, `gclid`, `gbraid`, `wbraid`, `ttclid`, `mc_cid`, `mc_eid`, `_gl`, `_ga`), `si` on Spotify and YouTube, and the `#fragment` on Instagram and Spotify; other parameters stay (ticket links can need theirs). The `Permissions-Policy` header allows location for this site only (`geolocation=(self)`); it used to block it everywhere, so "Perto de mim" never got a position.
- **Revisit when:** a ticket site's links break without a parameter we drop.

### 47. States in one module; the database allows only those (2026-11-28)

- **Decision:** `src/lib/states.ts` lists the states and each one's settings (`capitalOnly`, `locate`), plus the page paths (`homePath`, `venuesPath`, `submitPath`); map data stays in `src/components/map/cities.ts`. Code asks a state's settings instead of checking `uf === "sp"`. `useCurrentUf()` reads the state and page kind from the path for the header select, the "Enviar show" and "Casas" links and the footer. Migration 20261128000005 lets `venues.state` be only SP, RJ or PR. `VenueMap` and `SubmitForm` were split into hooks and pieces (`useMouseDrag`, `usePinchZoom`, `useLocate`, `VenuePicker`, `BandPicker`, `Field`).
- **Trade-off:** adding a state now also needs a migration widening the check.
- **Revisit when:** states come from the database instead of code.

### 48. vaul patched so non-modal drawers are really non-modal (2026-11-28)

- **Decision:** `patches/vaul+1.1.2.patch` (applied by `patch-package` in `postinstall`, dev dependency 8.0.1) makes vaul pass its `modal` prop to the Radix dialog it wraps. vaul 1.1.2 (the latest) never did, so every drawer was a modal dialog for Radix: the map and header were hidden from screen readers and focus was trapped while the desktop agenda or a venue box was open, even with `modal={false}`. The CSS that re-enabled clicks on the page (`body:has([data-nonmodal]…)`) is gone.
- **Alternatives:** removing aria-hidden by hand after Radix adds it (fights the library); replacing vaul (drag and snap points to rebuild).
- **Trade-off:** a vaul upgrade must keep or drop the patch (`patch-package` warns when it no longer applies).
- **Revisit when:** vaul passes `modal` itself, or is replaced.

### 49. Public repository: MIT license, no third-party data files, no seed (2026-11-29)

- **Decision:** the repository goes public under the MIT license. The files that came from others are removed from it: the "Nova cena BR - SP" spreadsheet, the venues compiled from A Newsletter da Música's map, and Caique's map drawing (unused since the IBGE map, decision 25). The seed script that read them is gone too, with `data/extra-venues.json`: production was seeded once at launch, local data comes from `./scripts/pull-prod-data.sh`, and the e2e tests load their own fixtures. `assets/` stays on the owner's machine, ignored by git. Both sources are still credited on `/sobre` and in the README.
- **Trade-off:** the removed files remain in the git history unless it's rewritten; a fresh database can only be filled from production or by hand.
- **Revisit when:** the history should be scrubbed of them, or a fresh environment needs starting data without production.

### 50. Boiling outlines beyond the map (2026-11-30)

- **Decision:** the map's "boiling" border (three jittered takes swapped a few times a second, no fade) carries over to the doodle outlines, by stepping `border-radius` through three takes (`boil-outline` in `globals.css`). Only what's live boils on its own: show cards for today (agenda and venue panel) and the map's Agenda tab when there are shows today. Buttons and show cards boil while hovered, focused or pressed; the agenda drawer and the venue panel boil for two rounds as they open, then stay still. Nothing boils with reduced motion.
- **Alternatives:** every card and container always boiling (constant repaints on old phones, a tiring page to read, and nothing would stand out); motion on hover only (loses the "tonight" signal).
- **Trade-off:** venue and band pages don't mark today's shows: they're cached for the day, so "today" there could be stale. vaul's slide-in animation names are repeated in our CSS so the drawers can boil alongside it.
- **Revisit when:** vaul renames its animations or is replaced, or old phones show jank in the agenda.

### 51. Show cards as sticky notes, with inked date stamps (2026-11-30)

- **Decision:** show cards (agenda, venue panel, venue and band pages, all through `ShowList`) get a pale sticky-note fill (`--note`) instead of the page's paper, and today's cards a stronger one (`--note-today`). The date stamp is inked solid (ink background, paper text), so the dates form a column to scan. The outline buttons inside already fill with the paper color, so on the tint they now read as separate pieces without a new color. Both themes have their own tints; ink and muted ink stay ≥ 4.5:1 on them.
- **Alternatives:** two or three rotating sticky-note colors (more playful, but the colors would mean nothing and compete with the map's pins); leaving the cards on the paper (the agenda reads flat, only a pencil line sets each card apart).
- **Trade-off:** one more pair of color tokens; the yellow becomes part of the look.
- **Revisit when:** the yellow clashes with a new color on the map or in the header.

### 52. PostHog for product analytics, cookieless until the visitor accepts (2026-11-30)

- **Decision:** `posthog-js` (runtime dependency, 1.456.2) to explore product analytics: page views, autocapture, heatmaps and session replay to start; custom events, server events, error tracking, flags, experiments and surveys in later phases. It loads only when `NEXT_PUBLIC_POSTHOG_KEY` is set, from `instrumentation-client.ts` once the browser is idle, through a dynamic import, so it stays out of `/`'s first-load JS. Events go through `/ingest` on our own domain (rewrites in `next.config.ts`, US cloud), so ad blockers don't drop them; that needs `skipTrailingSlashRedirect`. Under Brazil's LGPD, it runs in `cookieless_mode: "on_reject"`: until the visitor accepts in a small note at the bottom of the page, visits are counted without cookies or browser storage; accepting turns on cookies and session replay (inputs masked); refusing keeps it cookieless. The choice can be changed on `/sobre#privacidade`. Vercel Web Analytics stays (decision 38).
- **Alternatives:** cookieless always (no replay, no returning visitors); a full consent banner before any counting (loses the anonymous count); loading it in the first bundle (heavier first load).
- **Trade-off:** cookieless mode must be turned on in the PostHog project's settings, or those events are dropped. URLs with a trailing slash are no longer redirected to the one without. The first page view arrives a moment after load.
- **Revisit when:** PostHog drops the project setting for cookieless mode, or the exploration ends and one of the two analytics tools can go.

### 53. Named product events (2026-11-30)

- **Decision:** on top of page views and autocapture, the app sends named events, listed in `src/lib/track.ts`:
  - the map: `agenda_opened`, `venue_opened` (any way a venue opens, read from `?venue=`), `state_changed`;
  - shows: `show_opened`, `ticket_clicked` (from a card or the show page), `link_copied`, `calendar_added`, `directions_opened`, `band_link_opened`;
  - the submission form: `picker_search` (the query and how many results it found), `submission_started` (first field touched) and `submission_failed` (which fields).

  Client components call `track()`. Server-rendered links can't hold an onClick, so they carry `data-track` attributes (`trackAttrs()`), and one click listener, added when PostHog loads, sends them. The first funnel to build is map → `venue_opened` → `show_opened` → `ticket_clicked`.
- **Alternatives:** autocapture only (works, but events are named after CSS and text, which break when the UI changes); turning those server components into client components to hold onClick handlers (more JS for every visitor).
- **Trade-off:** clicks in the second or so before PostHog loads aren't counted. Searches typed in the pickers are sent as typed (band and venue names, not personal data).
- **Revisit when:** a funnel needs a step that isn't listed, or the server-side events of phase 3 replace the form ones.

### 54. Server events and error tracking in PostHog (2026-12-01)

- **Decision:** `posthog-node` (runtime dependency, 6.2.2) sends what the browser can't be trusted to send:
  - `submission_received` (approved, pending or invalid, with the fields that failed);
  - `band_fix_received`;
  - `item_reviewed` (kind and decision) and `venue_deleted`, from the admin.

  They go out through `after()`, once the response has left, so forms don't wait on PostHog. Visitors get a fresh id per event and no person profile; the admin is the fixed id `admin`, never their e-mail. Error tracking: the browser SDK captures uncaught errors and rejections (`capture_exceptions`), and `src/instrumentation.ts` sends server errors from `onRequestError` with the route, path (no query string) and digest.
- **Alternatives:** counting submissions in the browser (ad blockers and refused tracking hide them); Sentry for errors (one more service and SDK when PostHog already has error tracking).
- **Trade-off:** each server event is its own upload to PostHog, which is fine at this site's volume. Server events can't be tied to the visitor's browser session.
- **Revisit when:** submissions reach a volume where batching matters, or server events need to join browser funnels (then pass the browser's distinct id along with the form).

### 55. First PostHog experiment: show-card colors (2026-12-01)

- **Decision:** a multivariate flag, `show-card-colors`, with `control` (every card in the sticky-note yellow, decision 51) and `rotating` (yellow, pink and blue down the list, `--note-2` and `--note-3`). Today's cards keep the stronger yellow in both. The variant goes on `<html data-cards>`, and CSS does the rest, so `ShowList` doesn't change and server-rendered cards work too. Only visitors who accepted the analytics cookie take part: without it there's no stable id to keep someone in one variant, and nothing may be stored. Everyone else sees the control, and the flag isn't even read for them, so they never enter the results. Their last variant is kept in `localStorage` and applied by the theme script before first paint, so returning visitors don't see the cards change color; refusing later clears it. The goals to measure: `show_opened` and `ticket_clicked` (decision 53). Surveys need no code: the SDK shows any survey created in PostHog.
- **Alternatives:** reading flags on the server (cookies in public pages, which would stop them being cached); including visitors who didn't accept (they'd land in one bucket together, or switch variants between visits).
- **Trade-off:** the experiment only sees people who accepted, a smaller and maybe different group. On their first visit after accepting, the cards may change color once when the flags arrive.
- **Revisit when:** the experiment reaches a result. Then keep the winner, delete the flag and the losing CSS.

# Spec: Mapa dos Shows da Cena

Illustrated map of São Paulo independent venues + upcoming shows.

> **Status:** approved by Caique on 2026-11-27. The implementation plan is `docs/superpowers/plans/2026-11-27-mapa-dos-shows-v1.md`. It replaces `~/Downloads/sp-venues-map-spec.md`. Items marked **[unverified]** were not checked.

Last updated: 2026-11-27 (second session).
Developer: Caique, senior front-end engineer (Angular, React, Next.js, TypeScript), moving toward full stack. Based in São Paulo.

---

## 1. Who it's for and why

**Audience:** people in their teens and 20s who already go to São Paulo's small independent venues ("casas independentes"), but usually only one or two of them.

**What they want:**

1. **Follow a band:** "where is my favorite band playing next?"
2. **Find more venues:** see other spaces in the same scene and what's on there.

**What that means for the product:**

- The venue set is the **independent/DIY scene** (launch set: the 93 venues from `Nova cena BR - SP.csv` merged with the 44 from the newsletter map, deduplicated by name; §7.1), not Sesc or arenas.
- **Bands are first-class**, not just a text string inside an event. Searching or filtering by band is a core feature, not a later enrichment.
- Small venues are the ones least covered by curated agendas. **User submissions are therefore a core data source** (this reverses "user submissions = last resort" from the first session).

**Tone:** informal and playful. UI language: **pt-BR**.

**Non-goals (v1):** ticket sales, public user accounts, comments or social features (see §13 for future ideas), venues outside Greater São Paulo (but the schema has `city`/`state` so other regions can be added later).

## 2. Decisions so far

| Topic             | Decision                                                                                           | Source        |
| ----------------- | -------------------------------------------------------------------------------------------------- | ------------- |
| Platform priority | **Mobile first.** Assume older, low-end Android phones on mobile data                              | Caique        |
| Frontend          | Next.js (App Router), TypeScript, **SSR for SEO**                                                  | Caique        |
| UI components     | **UI SDK** (`@ui-sdk/react`, vercel-labs/ui): unstyled, behavior-only components (see §6)          | Caique        |
| Hosting           | Vercel Hobby (free)                                                                                | first session |
| Database          | Supabase Postgres (free tier)                                                                      | first session |
| Map               | Hand-drawn style map, not geographic. Pins placed by hand at `map_x`/`map_y` (percent of the map)  | first session |
| Cards             | One card open at a time                                                                            | first session |
| Theme             | Light and dark mode. Dark: **black background, white outline, white dots**. Active state: **blue** | Caique        |
| Motion            | Outline lines wobble slightly, like an animated doodle ("boiling line"). Childish, not refined     | Caique        |
| Fonts             | Hand-drawn fonts                                                                                   | Caique        |
| Event history     | Keep past events. Status: past / upcoming / canceled                                               | Caique        |
| Submissions       | Public form for events. New bands and new events both go through **admin approval**                | Caique        |
| Budget            | Everything on free tiers                                                                           | first session |
| Project name      | **Mapa dos Shows da Cena** (domain not decided)                                                    | Caique        |
| Caching           | Revalidate **once every 24h** (low traffic), plus on-demand after changes (§9)                     | Caique        |
| Accessibility     | A requirement for every feature, not a final pass (§10)                                            | Caique        |

## 3. Screens

### 3.1 Map (home)

- A full-width illustrated map of Greater São Paulo with one dot per venue.
- Tapping a dot works **like tapping a place pin in Google Maps**: the map stays visible, the pin becomes selected, and a panel opens with that venue's info and its upcoming shows.
- **Panel content:** venue name, neighborhood/city, Instagram, "abrir no Google Maps" (from `lat`/`lng` or address), then upcoming shows (date, time, bands, ticket link). Bands link to their band page.
- **Mobile, two heights (like Google Maps):**
  - **peek:** a short sheet with the venue name + next show; the map stays usable above it;
  - **expanded:** drag up or tap to see full info and all upcoming shows.
  - Tapping another dot swaps the content without closing. If the pin would be hidden behind the sheet, pan the map so it stays visible.
- **Active state:** the selected dot and its card must draw the eye (color change, scale and a small wobble or pulse). Other dots dim.
- Mobile: **bottom sheet** (UI SDK `Drawer`; check it supports a peek height/snap points, otherwise build the snap on top of it). Desktop: a **side panel** next to the map (like Google Maps on desktop).
- The open venue is reflected in the URL (`?venue=<slug>`) so a card can be shared. Esc or tapping the map closes it.

```
┌─────────────────────────┐
│  [logo]        ☾  [list]│
│     ╭──────╮            │
│    ╭╯ ● ●  ╰─╮          │   ● venue dot
│    │ ●◉●  ●  │          │   ◉ selected (active color, larger)
│    ╰─╮  ●   ╭╯          │
│      ╰──────╯           │
├─────────────────────────┤
│ CASA ROCKAMBOLE      ✕  │ ← bottom sheet
│ sex 28/11 · 21h         │
│  Banda A + Banda B   🎟 │
│ sáb 29/11 · 20h         │
│  Banda C             🎟 │
└─────────────────────────┘
```

### 3.2 Agenda (list view)

- Shows in chronological order, grouped as **Hoje / Amanhã / a chosen date** (UI SDK `Calendar` or `Date Picker` to pick a date).
- **Desktop:** map and agenda side by side. When a date is selected, the **dots of the venues with shows that day switch to the active state**.
- **Mobile:** map and agenda are **two full-screen tabs** (`Mapa` / `Agenda`). No dot highlighting by date on mobile.

### 3.3 Band search / band page (v1)

Added because of the audience in §1.

- **Search:** a field that searches band names, including aliases.
- **Last.fm in v1 (builder's call, 2026-11-27):** the admin band edit form has a `lastfm_url` field filled in by hand. The candidate-search script using the Last.fm API (§7.1) is **later**. Band pages show the Last.fm link only when it's set.
- **Band page** (`/bandas/<slug>`): name, year founded, links (Instagram, Spotify/other listening link, Last.fm), upcoming shows, then past shows.
- **Map:** the venues where the band has upcoming shows switch to the active state.

### 3.4 Submit an event

- Fields: **venue** (select), **date** (calendar picker), **time** (UI SDK `Time Input`), **bands** (multi-select combobox, **max 20**), ticket link (optional), price (optional).
- If a band isn't in the database, the submitter can type it as a **new band**. It's created as `pending` and needs admin approval.
- Every submitted event is created as `pending` and only appears publicly after approval.
- Anti-spam: no public accounts, so the form needs a captcha (Cloudflare Turnstile has a free tier **[unverified: current terms]**) plus rate limiting.
- **Venue not in the list:** the submitter can suggest a new venue (name, city/region, Instagram). It's created as `pending`. The event stays pending until the venue is approved.

### 3.5 Admin (`/admin`, separate area)

- A separate route, not linked from the public UI, `noindex`. Everything under `/admin` requires login.
- Lists of pending events and pending bands, each with approve, edit and reject.
- **Create events directly (builder's call):** the admin uses the same submit form; when the submitter is a logged-in admin, the event is created as `approved` with `source = admin`. This is how the agenda gets filled before submissions and the sheet sync pick up. No separate bulk-import screen in v1.
- Pending venues: approve, edit or reject. A venue can't go live without a position. _(Replaced: the placement tool is gone; admins paste the venue's Google Maps coordinates, which set the dot. See decision 37.)_
- Plus the review queue for unmatched venue names from the sheet sync (§7.3).
- **Admins: just Caique for now.** Login with **Google** (Supabase Auth Google provider; needs a free OAuth client in Google Cloud). No public sign-up.
- **Google only proves who you are; the `admins` table decides who is an admin.** After login, the server checks the Google account email against `admins`. Anyone else who signs in with Google gets "sem acesso" and can do nothing. RLS and every server action check the same table, so hiding the page is not the only protection.
- Google OAuth consent screen: basic scopes only (`openid email profile`), so no Google app verification needed **[unverified: current Google rules]**.
- **Allowlist in the database** (`admins` table), so more admin emails can be added later without code changes. In v1, add a row from the Supabase dashboard; no "manage admins" screen yet.
- All admins have the same rights. Every approval records who did it (`reviewed_by`).

## 4. The map asset

**Decided (2026-11-27):**

- **Claude drafts the map** as SVG in code; Caique reviews and adjusts. Deliverable: one SVG, one `<g>` per region with a stable id (e.g. `region-zona-oeste`), 2–3 jittered copies of each outline path for the wobble, fixed `viewBox` in portrait proportion.
- **Draw our own outline** of Greater São Paulo, split into regions:
  - the capital: Centro, Zona Oeste, Zona Norte, Zona Sul, Zona Leste;
  - **west/southwest:** Osasco, Taboão da Serra, Embu das Artes;
  - **ABC:** Santo André, São Bernardo do Campo, São Caetano do Sul, Diadema, Mauá (a newsletter venue is there);
  - **north-east:** Guarulhos;
  - **east (Alto Tietê):** Ferraz de Vasconcelos, Poá, Suzano, Mogi das Cruzes.
- **Distortion rules for the drawing:**
  - The **capital, west zone and centro are big**; that's where most venues are (Zona Oeste 33, Centro 16).
  - The **outlying cities are drawn small and pulled closer** than reality. Mogi das Cruzes is ~50 km east but holds only 7 venues, so the Alto Tietê chain (Ferraz → Poá → Suzano → Mogi) becomes a short string of small blobs hugging the east edge.
  - Cities with a single venue (Diadema, Taboão, Embu, Poá, Ferraz, Osasco, São Bernardo) can be just big enough for one or two dots plus a label.
  - **Portrait-friendly shape:** the real metro area is wide (east–west). On a phone held upright, a wide map leaves the west zone tiny. Bend or stack the drawing (e.g. Alto Tietê curling down/up along the edge) so it fills a tall screen. Check this on a 360×640 viewport before polishing.
- Every city/region has a **name label** ("Zona Oeste", "Santo André"…), typeset as SVG `<text>` in the hand-drawn font (builder's call): lighter than drawn lettering, easy to edit, and readable by screen readers and search engines.
- Use friendly, imperfect lines, drawn as SVG paths.
- **Exaggerate the west zone** (Pinheiros, Vila Romana, Perdizes, Consolação) so its dots don't overlap on a 360px phone. No zoom or inset in v1.
- The newsletter map below is **reference only**: venue list and rough positions. We don't copy its outline or illustrations.

**Reference:** page 2 of `assets/Mapa de Casas de Show - A Newsletter da Música.pdf`.

What it is:

- A hand-drawn, landscape page (stored rotated 90°) by _A Newsletter da Música_.
- It shows a blob-shaped outline of the city with a few internal borders and neighborhood names (Vila Romana, Perdizes, Pinheiros, Consolação, Bela Vista, Sta. Cecília, Bom Retiro, Santana, Vila Mariana, Sacomã, Vila Prudente, Aricanduva, Itaquera, Vila Císper, Santo André, Mauá).
- **44 numbered venues** appear as red dots, with illustrations of the venue façades around the edge.

What it means for us:

- **It's a scan (raster), not vector lines.** The wobbling-line animation needs SVG paths. The outline is simple, so **trace it by hand into a small SVG** (a few paths). Tracing makes Plan A and Plan B (a simple Greater SP outline split into east/north/south/west regions) almost the same work. The difference is mostly whose shapes and labels we follow.
- **Pins crowd together.** About 30 of the 44 venues sit in Pinheiros, Vila Romana, Perdizes and Consolação. On a 360px-wide phone, those dots overlap. We need one of:
  - pinch-zoom/pan on the map;
  - a "zoom into the west zone" inset;
  - a cartoon map that deliberately exaggerates the dense area. Hand-drawn maps can distort freely, and that may be the cheapest option.
- **The venue list is a ready-made seed** for the `venues` table (names and rough positions).
- **Rights:** it's someone else's artwork. Ask _A Newsletter da Música_ for permission before copying the outline or using the façade illustrations, and credit them. If we only trace a generic city outline, the risk is lower, but credit is still the decent thing to do.

## 5. Visual design and motion

- **Dark:** `#000` background; outline and dots in the **same white** (ink color). Active dot and card accent: **blue**, a bright one that reads on black (e.g. ~`#3B82F6`, ≈5.7:1 on black; final value TBD). Venues with no shows in range: dot at reduced opacity.
- **Light mode:** the inverse (paper-white background, black ink).
  - Use CSS variables per theme.
  - **First visit follows the operating system** (`prefers-color-scheme`). A **toggle button** switches themes, and the user's choice is saved in `localStorage` and applied before first paint by a tiny inline script (no flash). Not a cookie, to keep pages static (Caique, 2026-11-27).
- **Boiling-line wobble on low-end phones.** Cheap approach: draw 2-3 slightly different versions of each outline path and **swap them in steps** (`steps()` CSS animation on opacity/visibility, ~4-8 fps). Avoid:
  - animated SVG filters (`feTurbulence`/`feDisplacementMap`): heavy on GPUs, drains battery;
  - per-frame JS path morphing.
- **Respect `prefers-reduced-motion`:** stop the wobble.
- **Fonts:** a hand-drawn display font for titles plus a very legible font for event details (dates and ticket links must read easily at small sizes).
  - Fonts must cover pt-BR accents (ã, ç, é…).
  - Load them with `next/font`, subset to Latin, and use `font-display: swap`.
- **Performance budget (proposal):** first load under ~150 KB JS, map SVG under ~30 KB, readable on a slow 3G connection.
  - No map library and no heavy animation library.
  - Zoom/pan, if needed, via a small library or native CSS/pointer events. Measure before adding a dependency.

## 6. UI SDK notes

Checked 2026-11-27 from the repo and docs:

- **What it is:** `npm install @ui-sdk/react @ui-sdk/core`. **Unstyled** components that handle behavior (keyboard, focus, dismissal, ARIA). We bring all the styling, which suits a fully custom hand-drawn look.
- **Imports are per component** (`@ui-sdk/react/drawer`), which is good for bundle size.
- **Requires React 19+.** Fine with current Next.js.
- **Beta, under Vercel beta terms; APIs may change.** Launched 2026-11-12. Pin the exact version and expect breaking changes.
- **What we'd use:**
  - `Drawer`: bottom sheet;
  - `Dialog`/`Popover`: desktop card;
  - `Calendar`/`Date Picker`: agenda date and submit date;
  - `Time Input`: submit time. It's a typed input, not a scroll wheel; check that it's comfortable on mobile;
  - `Combobox` (multi-value): bands, max 20, enforced in code and on the server;
  - `Select`: venue;
  - `Tabs` or `Segmented Control`: map/agenda;
  - `Toast`: "submitted, waiting for approval";
  - `Field`: form validation messages.
- **No theme or dark-mode system, no form library.** Theming is our CSS variables plus the components' `data-*` state attributes.
- **Check before committing:** which components need `"use client"` (affects SSR and bundle size), and whether `Drawer` drag behaves well on low-end Android.

## 7. Data

### 7.1 Sources, re-prioritized for the independent scene

1. **Seed venues:** the 93 from the CSV merged with the 44 from the newsletter map (dedupe by normalized name; a newsletter venue missing from the CSV is added). Every seeded venue needs a dot position before launch (placement tool, §3.5). Plus the community My Maps KML for coordinates (for "open in Google Maps" links).
2. **User submissions (with approval):** now a primary source, because small venues mostly announce on Instagram only.
3. **Polvo Manco agenda sheet** (https://docs.google.com/spreadsheets/d/1AIoSqsiZXkvLVte5mBdrZzMFJGXczAby8TN4QtnSHQo, tab `gid=0`). Columns: `EVENTO`, `DATA`, `LOCAL`, `HORA`, `VALOR (R$)`, `CIDADE`, `INGRESSOS`. Known parsing cases (from the first session): date ranges like `27 e 28/11/2026` (one event per day); `HORA` like `20h e 18h` or `--`; `VALOR` like `Grátis`, `35 a 70`, `--`; `EVENTO` lists acts separated by `+` or `|`; `LOCAL` is a venue name only. Read via CSV export (`/export?format=csv&gid=0`). Sync: synced on a schedule, **keeping only rows whose venue matches one of ours.** It leans toward Sesc and bigger venues across the state, so expect a small number of matching rows. Measure the match rate before investing in parsing edge cases.
4. **Bands: `assets/Nova cena BR - SP.csv`** is the seed (likely the "bands sheet" from the first session).
   - **Band columns:** `Bandas`, `Estilo` (ignored), `Fundação`, `Links para ouvir`, `Redes sociais`.
     - 260 bands, all names unique, all with an Instagram link.
     - Listening links: 91 Spotify, 96 Linktree, the rest scattered. Strip the `fbclid` tracking params.
     - **`Estilo` is not imported.** We don't track genre.
     - Founded 2021–2025 mostly: a young scene.
   - **Venue columns** (side table in the same file): `Casas de shows`, `Região ou cidade`, `Redes sociais`.
     - **93 venues** with region and Instagram, more than the 44 on the newsletter map.
     - Regions: Zona Oeste 33, Centro 16, Zona Leste 11, Mogi das Cruzes 7, Zona Sul 5, Santo André 4, Zona Norte 3, Guarulhos 3, Suzano 3, and one each in Ferraz de Vasconcelos, Diadema, Osasco, Taboão da Serra, Embu das Artes, São Bernardo do Campo, Poá, and one venue tagged "Alto Tietê" (a region, not a city: look up its real city on import). Normalize "Zona oeste" to "Zona Oeste".
     - This becomes the **venue seed**, merged with the 44 from the newsletter map. **All of these cities are on the map** (§4).
   - **Last.fm link per band:** find candidates with the Last.fm API (`artist.search` / `artist.getInfo`, free API key). **An admin confirms each match.** Young bands often have no Last.fm page, or share a name with another artist or a common word (e.g. "Lotico", "Mevoi" may collide or not exist), so automatic matching would attach wrong profiles. Store the confirmed `lastfm_url`. The same API gives listeners/playcount for the later popularity tags. **[unverified: current Last.fm API terms, attribution and rate limits]**
   - The 91 Spotify links give exact Spotify artist IDs. Spotify's Web API returns followers/popularity but not monthly listeners. **[unverified: Spotify restricted API access for new apps in late 2024; check what's still available]**
5. **Later:** venue websites (schema.org `Event`), Bandsintown per-artist lookups, flyer extraction from images. Instagram scraping stays a last resort (Meta terms).

Unchanged from the first session: ask Polvo Manco and the My Maps creator for permission and give credit; never fetch the sheet from the browser.

### 7.2 Schema (updated)

```sql
venues(id, slug, name, neighborhood, region,       -- region: centro/oeste/norte/sul/leste/abc/alto-tiete/...
       city, state,                                 -- e.g. 'São Paulo', 'SP'; for future expansion to other regions
       status,                                      -- pending | approved | rejected
       map_x, map_y, lat, lng, instagram, website, address)
venue_aliases(alias, venue_id)

bands(id, slug, name, founded_year,
      instagram, listen_url, spotify_id, lastfm_url,
      status)                                       -- pending | approved | rejected
band_aliases(alias, band_id)                        -- sheet spelling variants

events(id, venue_id, starts_at timestamptz, title,  -- title optional, e.g. festival name
       price_min, price_max, is_free, ticket_url,
       canceled_at,                                 -- null = not canceled
       review_status,                               -- pending | approved | rejected
       source,                                      -- sheet | submission | admin
       source_ref, raw jsonb, submitted_at, reviewed_by, reviewed_at)
event_bands(event_id, band_id, position)            -- position 0 = headliner; max 20 per event

unmatched_venues(name, first_seen, sample_event)
admins(email primary key, added_at)                -- RLS: only admins can read; checked on login and in every admin action
```

**Names with accents and special characters** (e.g. "Gürgel", "Zagüaraz", "Cafundó"):

- Database, connections and pages are **UTF-8** end to end (Supabase default; `<meta charset="utf-8">` via Next.js). Read the CSV as UTF-8 and strip a BOM if present.
- **Store names exactly as the band/venue writes them**, normalized to Unicode **NFC** on insert, so the same name typed on a Mac or on Android (composed vs. decomposed accents) is the same string. Trim and collapse whitespace.
- **Slugs** are ASCII: remove accents, lowercase, `-` for spaces ("Zagüaraz" → `zaguaraz`); add a number on collision.
- **Search and matching ignore accents and case**: Postgres `unaccent` + `lower` (an indexed `search_name` column or a functional index), so "gurgel" finds "Gürgel". The same normalization is used for alias matching in the sheet sync and for duplicate checks on submitted bands and venues.
- Fonts must include the needed glyphs (ü, ã, ç, é…); check the hand-drawn font, since many lack them.
- One test with a list of tricky names (accents, ü, apostrophes, `&`, emoji) through insert → slug → search → page.

**Past/upcoming/canceled.** Proposal: don't store "past" or "upcoming". Derive them from `starts_at` vs. now, and store only `canceled_at`. A stored "past" flag would need a job to flip it and can drift. Display status is:

- `canceled` if `canceled_at` is set;
- otherwise `past` if `starts_at < now()`;
- otherwise `upcoming`.

**Moderation is a separate field (`review_status`)** because a pending submission can also be in the past or canceled.

**Old events are no longer deleted** (the first session's spec said to delete them on each sync). Public queries filter on `review_status = 'approved'`.

**RLS:**

- Anonymous users can read approved venues, bands and events.
- Inserts from the submit form go through a server action that validates input and checks the captcha. Don't expose direct anonymous inserts to the tables.
- Admin writes require an admin role.

### 7.3 Sheet sync

The Google Sheet can't push events to us unless its owner adds an Apps Script trigger. Polvo Manco owns the sheet, so that's unlikely. "Event-driven" therefore becomes **polling**:

1. Fetch the CSV once a day (same daily job as revalidation; more often is pointless with a 24h cache).
2. Hash the content and skip if nothing changed.
3. Upsert the rows.
4. Cancel rows that disappeared: proposal is to mark them `canceled` only if the date is still in the future, and only after the row is missing on 2 consecutive syncs.
5. Unmatched venues go to `unmatched_venues`.

## 8. Backend: recommendation

No separate backend service. The "backend" is:

1. **Next.js server actions / route handlers** for the submit form and the admin approvals: validation (Zod), captcha check, inserts with the service role, then `revalidatePath`/`revalidateTag` so approved events show up right away.
2. **Supabase:** Postgres, Auth (admins only) and RLS.
3. **Daily scheduled job** (GitHub Actions, or Vercel Hobby cron, which allows once a day). Right after midnight in São Paulo it runs the sheet sync (if enabled) and then triggers revalidation. A TypeScript script using the same types as the app.

**Why this instead of a separate API (NestJS, Go, Python, etc.):** the workload is small CRUD plus one polling job. A second service would mean a second deploy, more secrets and more hosting, with no free-tier benefit.

**When to revisit:** heavy scraping or flyer image extraction (LLM vision) outgrows server actions and GitHub Actions minutes. That can become a separate worker later.

## 9. Architecture notes (unchanged unless stated)

- Server components read from Supabase with the public anon key.
- Pages are statically generated and refreshed **once every 24h** (low traffic).
- **On-demand revalidation** after an admin approves/edits something and after a sheet sync that changed data, so approved shows don't wait up to 24h.
- **Date labels** ("Hoje", "Amanhã", past vs. upcoming) depend on the current day, and a page cached at 15h would still say "Hoje" for yesterday after midnight. So the daily revalidation is **triggered right after midnight (America/Sao_Paulo)** by the scheduled job, not left to a 24h timer from a random request.
- **SEO:** venue pages (`/casas/<slug>`) and band pages (`/bandas/<slug>`) as real server-rendered URLs, with schema.org `MusicEvent` JSON-LD, `sitemap.xml` and Open Graph images for sharing. The `?venue=` map state is for sharing a card; the indexable content lives on the slug pages.
- **Free-tier caveats** (from the first session):
  - Vercel Hobby is non-commercial only.
  - Supabase free projects pause after inactivity and have a size cap **[unverified: current limits]**; regular syncs keep it active.

## 10. Accessibility

- Dots are real `<button>`s with labels (e.g. "Casa Rockambole, 3 shows").
- The bottom sheet traps focus and closes with Esc.
- Active state is not shown by color alone: also size or outline, because red/green is the most common color blindness and both are candidate accent colors.
- Contrast: white on black is fine. The active blue must reach ≥3:1 against the background in both themes (a non-text element). Light mode likely needs a darker blue than dark mode.
- Reduced motion turns off the wobble.
- **Target: WCAG 2.2 AA.** Each feature is done only when it passes keyboard use, screen reader (TalkBack on Android is the main one for this audience; VoiceOver as a second) and contrast checks.
- **The map is not the only way in:** everything the map shows is also reachable as a list (agenda, venue pages, band pages), so screen reader users don't depend on dot positions.
- **Focus management:** opening the venue panel moves focus to its heading; closing returns focus to the dot. The panel has a visible close button (not only drag or Esc).
- **Touch targets** at least 44×44px, even when the dot looks smaller (invisible hit area). Matters in the crowded west zone.
- Form fields have visible labels and error messages read by screen readers (UI SDK `Field`). The 20-band limit and captcha errors are announced, not only colored.
- `lang="pt-BR"` on the page; dates and times read naturally ("sexta, 28 de novembro, 21h").

## 11. Build order (draft)

1. Draft the map SVG (Claude) and test pin density on a real low-end phone (spike).
2. Scaffold Next.js + UI SDK + Supabase; themes, fonts.
3. Migration: tables, RLS, seed venues (CSV 93 + newsletter 44, merged) and bands (CSV 260).
4. Map + bottom-sheet card + URL state (read-only, seed data).
5. Agenda view + highlighted dots per date.
6. Submit form + admin approval.
7. Sheet sync (GitHub Actions) + unmatched-venue queue. **Optional for v1:** only if Polvo Manco agrees; nothing else depends on it.
8. Band pages/search, SEO pages, deploy.
9. Later: popularity tags (Instagram followers / Spotify monthly listeners / Last.fm scrobbles), more sources.

## 12. Open questions (in suggested order)

1. ~~Map plan A vs B~~ **Decided:** draw our own outline, exaggerate the west zone (§4).
2. ~~Band search in v1?~~ **Decided:** yes, band search and band pages are in v1 (§3.3). Bands are seeded from `Nova cena BR - SP.csv`, with an admin-confirmed Last.fm link (§7.1).
3. ~~Map and agenda on mobile~~ **Decided:** tabs on mobile, side by side with lit-up dots on desktop (§3.2).
   4b. ~~Map area~~ **Decided:** all CSV cities are drawn on the map, small and pulled close (§4).
4. ~~Venues not in our list~~ **Decided:** submitters can suggest new venues; admin approves and places the dot (§3.4, §3.5).
5. ~~Colors~~ **Decided:** dots use the outline color (white on black, black on white); active = blue (§5).
6. ~~Who are the admins?~~ **Decided:** just Caique; email allowlist table so others can be added later (§3.5).
7. **Permissions:** A Newsletter da Música (map), Polvo Manco (agenda), My Maps creator. Not asked yet (2026-11-27). Polvo Manco's answer decides whether step 7 of §11 ships in v1.
8. ~~Bands sheet~~ **Decided:** `Nova cena BR - SP.csv` seeds bands and venues (§7.1). Still to do: ask its author for permission and credit them.
9. **Popularity tags:** later, as decided. Note that Instagram follower counts have no legal API for accounts you don't own, so Spotify or Last.fm are more realistic.
10. ~~Name~~ **Decided:** Mapa dos Shows da Cena. Domain still open.

## 13. Future ideas (not v1)

- **"Quero ver ao vivo":** when a band search has no upcoming shows, the user can say they want to see that band live, and in which city/area. Useful signal for bands and venues. Needs some identity or anti-spam (accounts or at least a captcha + email).
- **"Procurando companhia":** people who don't want to go alone can say they're going to a show and find others going too. Needs accounts, moderation and safety features (blocking, reporting); a big step from v1's no-accounts design.
- Popularity tags for bands (Last.fm listeners, Spotify followers).
- Automatic Last.fm candidate search for the admin.
- More data sources (venue websites, flyer extraction).
- Other regions/states (schema already has `city`/`state`).

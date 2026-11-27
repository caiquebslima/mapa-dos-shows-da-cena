# Mapa dos Shows da Cena v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A mobile-first, pt-BR website with a hand-drawn map of Greater São Paulo's independent venues. Tapping a venue shows its upcoming shows. The site also has an agenda by date, band search and band pages, a public submission form, and an admin area with Google login that approves submissions.

**Architecture:**

- A single Next.js App Router app on Vercel, with public pages statically generated. Revalidation happens once a day just after midnight in São Paulo, plus on demand after admin changes.
- Supabase Postgres holds the data, with RLS (row-level security) and Google Auth for admins.
- Submissions and admin actions are server actions. Selection state (`?venue=`, `?date=`, `?view=`) is read on the client, so pages stay static.

**Tech Stack:**

- Next.js (latest stable, App Router) + React 19 + TypeScript.
- UI SDK (`@ui-sdk/react` + `@ui-sdk/core`, exact version pinned).
- Supabase (`@supabase/supabase-js`, `@supabase/ssr`, Supabase CLI for local DB and migrations).
- Zod for validation.
- Vitest for unit and DB integration tests; Playwright + `@axe-core/playwright` for e2e and accessibility.
- Cloudflare Turnstile.

**Spec:** `docs/spec.md`. Read it alongside this plan; section numbers below (§) refer to it.

## Global Constraints

- UI language pt-BR; `<html lang="pt-BR">`. All user-facing copy in Portuguese.
- Mobile first: design and test at **360×640** first, desktop breakpoint at **≥ 1024px**.
- Performance budget: first-load JS **< 150 KB** (gzipped) on `/`; map SVG markup **< 30 KB**. No map library, no animation library.
- Accessibility: **WCAG 2.2 AA** for every task. Each e2e page test runs axe in **both color schemes** (Playwright `colorScheme: 'light'|'dark'`) with zero violations.
- Toolchain: Node 24 (`.nvmrc`), npm 11 (`packageManager`), exact dependency versions (`.npmrc save-exact`).
- Docs: any choice the plan leaves open gets an entry in `docs/decisions.md`; README and `docs/architecture.md` stay accurate when a task changes setup or structure.
- Time zone for all date logic: **`America/Sao_Paulo`**. `starts_at` is `timestamptz`.
- Text: store names NFC-normalized, trimmed, whitespace collapsed. Slugs are ASCII. Search and matching ignore accents and case (§7.2).
- Colors:
  - dark theme: background `#000`, ink (outline + dots) `#fff`;
  - light theme: background paper white, ink black;
  - active = blue, ≥ 3:1 against the background in each theme. Start from `#3B82F6` in dark and `#1D4ED8` in light.
- Motion: outline wobble = 2–3 path variants swapped with a `steps()` CSS animation at 4–8 fps. Off under `prefers-reduced-motion: reduce`. No animated SVG filters.
- Dot hit area **44×44px**, even when the drawn dot is smaller.
- Max **20 bands** per event, enforced in the client and on the server.
- Public reads only return rows with `status = 'approved'` (venues/bands) or `review_status = 'approved'` (events).
- Secrets (`SUPABASE_SERVICE_ROLE_KEY`, `TURNSTILE_SECRET_KEY`, `CRON_SECRET`, `REVALIDATE_SECRET`) are server-only and never imported into client components. Use `import "server-only"`.
- Pin the UI SDK version exactly (no `^`). It's beta (§6).
- Local DB tests need Docker running (`supabase start`).

**Theme (Caique, 2026-11-27):**

- On the first visit the theme follows the operating system (`prefers-color-scheme`).
- A **toggle button** lets the user switch, and that choice is saved in `localStorage` and wins from then on.
- A tiny blocking inline script in `<head>` applies the saved choice before first paint, so there's no flash.
- No cookie: reading cookies on the server would make every page dynamic and break the 24h static cache (§9).
- Spec §5 is already updated.

**Guided setup (Caique, 2026-11-27):** Caique does the cloud setup himself to learn it (Supabase project, Google OAuth client, Vercel project, env vars, domain). Steps marked **[GUIDED]** are run as a walkthrough:

- the agent stops and explains what the service is and why we need it;
- it gives one action at a time, with what to click or type and what Caique should see after;
- it waits for Caique to confirm each step, then verifies with a command or test before continuing.
- Never use credentials on Caique's behalf. Caique pastes secrets into `.env.local` or Vercel himself; the agent never asks for them in chat.
- Each walkthrough ends with a `docs/setup/<service>.md` written from what was actually done, so it can be repeated.

## Review Focus

1. **Crowded west zone on a 360px phone:** ~33 dots in Zona Oeste. Expect each dot to stay tappable and the right one to open. Test: Task 8, "pin centers are ≥ 24px apart at 360×640" (the WCAG 2.2 AA target-spacing rule).
2. **Shows just after midnight / late-night shows:** a show at 00:30 on Saturday belongs to Saturday in São Paulo, not to Friday or to UTC. Expect "Hoje"/"Amanhã" and the date grouping to use São Paulo days. Test: Task 3, `dayKey` and `dayLabel` cases at 23:59/00:30 BRT.
3. **The same band or venue typed differently in a submission** ("gurgel", "Gürgel ", decomposed "u+¨"): expect a match with the existing record, not a new pending duplicate. Test: Task 12, "submitting a known band name with different accents/case reuses the existing band".
4. **An event whose venue or bands are still pending** must not appear publicly, even after the event itself is approved. Test: Task 13, "approving an event whose venue is pending is refused with a message".
5. **Venues without a dot position** (all seeded venues start like this) must not render a dot or crash the map. They still appear on venue pages and in the agenda. Test: Task 8, "venues with null map_x are not rendered as pins".

---

## File Structure

```
music-venues-map/
  assets/                          # existing: CSV, PDF (source material, not served)
  data/newsletter-venues.json      # 44 venues transcribed from the PDF (Task 5)
  docs/spec.md                     # existing
  docs/setup/*.md                  # written during [GUIDED] steps (Tasks 11, 14)
  data/events-template.csv         # Caique's event spreadsheet template (Task 13b)
  docs/architecture.md, docs/decisions.md   # Task 1
  README.md, CLAUDE.md, .nvmrc, .npmrc, .editorconfig, .env.example  # Task 1
  .claude/settings.json            # Task 1
  .github/workflows/ci.yml         # Task 1
  supabase/
    config.toml                    # supabase init
    migrations/0001_schema.sql     # tables, extensions, search function (Task 4)
    migrations/0002_rls.sql        # is_admin(), policies (Task 4)
    migrations/0003_submissions.sql# submission_log for rate limit (Task 12)
  scripts/seed.ts                  # CSV + newsletter -> DB (Task 5)
  scripts/sync-sheet.ts            # optional sheet sync (Task 15)
  src/
    app/
      layout.tsx                   # fonts, theme script, lang, header
      page.tsx                     # home: map + agenda (Tasks 8, 9)
      casas/[slug]/page.tsx        # venue page (Task 10)
      bandas/page.tsx              # band search (Task 10)
      bandas/[slug]/page.tsx       # band page (Task 10)
      enviar/page.tsx, enviar/actions.ts      # submission (Task 12)
      admin/...                    # admin area (Tasks 11, 13)
      api/cron/daily/route.ts      # midnight revalidation (Task 14)
      api/revalidate/route.ts      # secret-protected revalidate (Task 14)
      sitemap.ts, robots.ts        # SEO (Task 10)
    components/
      map/regions.ts, map/wobble.ts, map/MapArt.tsx, map/VenueMap.tsx, map/Pin.tsx
      venue/VenuePanel.tsx, venue/ShowList.tsx
      agenda/Agenda.tsx
      bands/BandSearch.tsx
      submit/SubmitForm.tsx
    lib/
      text.ts                      # normalizeName, toSlug, searchKey, cleanUrl
      dates.ts                     # dayKey, dayLabel, formatShowDateTime, eventStatus
      regions.ts                   # CSV region/city -> {region, city, state}
      seed/nova-cena.ts, seed/merge.ts
      supabase/server.ts, supabase/admin.ts, supabase/browser.ts
      db/queries.ts                # public read queries
      db/types.ts                  # generated: supabase gen types
      auth/admin.ts                # requireAdmin
      submissions/schema.ts, submissions/turnstile.ts, submissions/rate-limit.ts
      revalidate.ts                # revalidateAll()
      sheet/parse.ts               # optional (Task 15)
    styles/theme.css
    components/theme/theme-script.ts, components/theme/ThemeToggle.tsx  # Task 1
  tests/unit/*.test.ts             # Vitest
  tests/db/*.test.ts               # Vitest against local Supabase
  tests/e2e/*.spec.ts              # Playwright
  vercel.json                      # cron
  .github/workflows/sync-sheet.yml # optional (Task 15)
```

---

### Task 1: Scaffold, repo standards, docs, theme, fonts

**Files:**

- Create:
  - Next.js app at repo root (`npx create-next-app@latest . --ts --app --src-dir --eslint --no-tailwind --import-alias "@/*"`);
  - **Standards:** `.nvmrc`, `.npmrc`, `.editorconfig`, `.prettierrc`, `.gitignore` additions, `.env.example`, `.github/workflows/ci.yml`;
  - **Docs:** `README.md`, `CLAUDE.md`, `docs/architecture.md`, `docs/decisions.md`;
  - **Claude config:** `.claude/settings.json`;
  - **Code:** `src/styles/theme.css`, `vitest.config.ts`, `playwright.config.ts`.
- Modify: `src/app/layout.tsx`, `package.json` (scripts, `engines`, `packageManager`)
- Test: `tests/e2e/theme.spec.ts`, plus the CI workflow running green

**Interfaces:**

- Produces:
  - CSS variables `--bg`, `--ink`, `--active`, `--muted-ink`. Light values sit on `:root`; dark values sit in `@media (prefers-color-scheme: dark) { :root { … } }`. Explicit overrides: `:root[data-theme="light"]` and `:root[data-theme="dark"]` win over the media query. `color-scheme` is set to match.
  - `themeScript: string`: a self-invoking JS string inlined in `<head>`. In try/catch, it reads `localStorage.theme` (`"light"|"dark"`) and sets `document.documentElement.dataset.theme`. With nothing saved, it sets nothing, so the OS preference applies.
  - `<ThemeToggle/>` (client): a `<button>` whose `aria-label` names the target theme (`"Mudar para tema claro"` / `"Mudar para tema escuro"`). It reads the current effective theme (`dataset.theme` or `matchMedia`), then on click sets `dataset.theme` and saves to `localStorage`.
  - Font CSS variables `--font-display`, `--font-body`.
  - npm scripts used by every later task: `dev`, `build`, `lint`, `typecheck` (`tsc --noEmit`), `format`, `test` (Vitest unit), `test:db` (Vitest `tests/db`), `test:e2e` (Playwright), `db:reset`, `db:types`, `seed`.

- [ ] **Step 1: Scaffold and pin the toolchain.**
  - `git init`; scaffold Next.js.
  - `.nvmrc`: `24`. Node 24 is the current LTS line; the dev machine runs v24.22.3.
  - `package.json`: `"engines": { "node": ">=24 <25", "npm": ">=11" }` and `"packageManager": "npm@11.19.1"`.
  - `.npmrc`: `engine-strict=true` and `save-exact=true`, so every dependency is pinned exactly (this also covers the UI SDK beta).
  - Install `@ui-sdk/react @ui-sdk/core`, plus dev deps `vitest @playwright/test @axe-core/playwright prettier tsx`.
  - `.editorconfig`: 2 spaces, LF, UTF-8, final newline.
  - Prettier with defaults, plus `eslint-config-prettier`.
  - `.env.example` lists every env var used in this plan, with a one-line comment each and no values.
  - Playwright projects: `mobile` (360×640, Android Chrome UA) and `desktop` (1280×800).
  - Commit.
- [ ] **Step 2: Write the failing e2e test** `tests/e2e/theme.spec.ts`:
  - with `colorScheme: 'dark'`, the body background is `rgb(0, 0, 0)` and the text color is `rgb(255, 255, 255)`;
  - with `colorScheme: 'light'`, it is the paper white from `theme.css` with black text;
  - with `colorScheme: 'dark'` and empty storage, `html` has no `data-theme` (OS applies), and the toggle reads `"Mudar para tema claro"`;
  - clicking it switches to light; after reload it is still light while the OS is dark, and the first recorded `data-theme` (via `page.addInitScript`) is already `"light"`, i.e. no flash;
  - the toggle is reachable by keyboard and works with Enter and Space;
  - axe finds 0 violations in both schemes;
  - `html[lang]` is `"pt-BR"`.
- [ ] **Step 3:** Run `npm run test:e2e -- theme`. Expected: FAIL.
- [ ] **Step 4: Implement** `theme.css`, `src/components/theme/theme-script.ts`, `src/components/theme/ThemeToggle.tsx` and `layout.tsx` (`<html lang="pt-BR" suppressHydrationWarning>`, with the toggle in the header).
  - Fonts via `next/font/google`, `subsets: ['latin', 'latin-ext']`, `display: 'swap'`: **Patrick Hand** for display, **Atkinson Hyperlegible** for body.
  - Manually check that Patrick Hand renders `ü ã ç é õ â`. If it doesn't, pick another hand-drawn Google font that does and record the choice in `docs/decisions.md`.
- [ ] **Step 5:** Run. Expected: PASS.
- [ ] **Step 6: Write the docs.** Each doc has one job; don't repeat content across them, link instead. Plain English, short.
  - **`README.md`:** what the project is (2–3 lines, pt-BR audience, link to `docs/spec.md`); requirements (Node from `.nvmrc`, npm, Docker for local Supabase); local setup (`nvm use`, `npm ci`, `cp .env.example .env.local`, `npx supabase start`, `npm run db:reset`, `npm run seed`, `npm run dev`); the npm scripts table; project layout (top-level folders, one line each); links to architecture, decisions and the plan. Credits section: A Newsletter da Música, the author of `Nova cena BR - SP.csv`, Polvo Manco (if the sync is enabled).
  - **`docs/architecture.md`:**
    - a diagram in text (browser → Vercel static pages / server actions → Supabase; Vercel cron → revalidate; optional GitHub Action → sheet → Supabase);
    - data model summary (link to the migrations as the source of truth);
    - rendering and caching (static + daily midnight revalidation + on-demand; client-side URL state);
    - auth (Google → `admins` table → RLS);
    - where each concern lives in `src/`.
  - **`docs/decisions.md`:** a numbered log, one entry per decision. Each entry has: date, decision, alternatives considered, trade-off, and what would make us revisit it. Seed it from the spec with:
    1. no separate backend;
    2. hand-drawn SVG map instead of a geographic map;
    3. our own outline, west zone exaggerated;
    4. UI SDK (beta) for components;
    5. past/upcoming derived from the date, only `canceled_at` stored;
    6. separate `review_status` for moderation;
    7. 24h static cache with midnight revalidation;
    8. theme defaults to the OS, user toggle saved in `localStorage` (not a cookie, to keep pages static);
    9. client-side URL state to keep pages static;
    10. Google login + `admins` allowlist;
    11. submissions open to all with captcha + rate limit;
    12. Last.fm link entered by hand in v1;
    13. `Estilo` (genre) not tracked;
    14. sheet sync optional, polling not push;
    15. Node 24 / npm 11, exact dependency versions.
        Later tasks append an entry whenever they make a choice the plan left open.
  - **`CLAUDE.md`** (for AI agents working in this repo; under ~80 lines):
    - one-paragraph project summary with links to the spec, architecture and decisions;
    - the exact commands (from the scripts table);
    - **rules:**
      - UI copy in pt-BR; code, comments and commits in English;
      - mobile first at 360×640;
      - WCAG 2.2 AA, so every UI change keeps the axe e2e checks green in both color schemes;
      - all dates through `src/lib/dates.ts`, never raw `Date` formatting;
      - all name handling through `src/lib/text.ts`;
      - public queries only in `src/lib/db/queries.ts` and only approved rows;
      - `requireAdmin()` first in every admin page and action;
      - secrets only in `server-only` modules;
      - no new runtime dependency without a `docs/decisions.md` entry;
      - check the 150 KB JS budget on `next build`;
    - **workflow:** TDD (test first), Conventional Commits, run `lint`, `typecheck` and `test` before committing, and update `docs/decisions.md` when choosing something the spec or plan left open;
    - **don't:** edit `assets/`, hand-edit `src/lib/db/types.ts` (regenerate it), or call the Polvo Manco sheet from the browser.
  - **`.claude/settings.json`:** allow the npm scripts above, `npx supabase *` and `git status/diff/log`, so agents get fewer permission prompts. No hooks and no project skills in v1. Record the reason in `docs/decisions.md`: add a project skill only when a workflow repeats, e.g. a "place venue dots" helper.
- [ ] **Step 7: CI.** `.github/workflows/ci.yml`:
  - on pull requests and pushes to `main`;
  - `actions/setup-node` with `node-version-file: .nvmrc` and npm cache;
  - `npm ci`, then `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.
  - DB and e2e tests stay local in v1 (they need Docker/Supabase); note that in the README.
  - Run `npm run lint && npm run typecheck && npm test && npm run build` locally. Expected: all pass.
- [ ] **Step 8:** Commit (spec §5 already says the theme follows the OS). Commit message: `chore: scaffold app, repo standards, docs and theme`.

### Task 2: Text normalization

**Files:**

- Create: `src/lib/text.ts`
- Test: `tests/unit/text.test.ts`

**Interfaces:**

- Produces:
  - `normalizeName(s: string): string`: NFC, trim, collapse inner whitespace to a single space;
  - `toSlug(s: string): string`: NFD, strip combining marks, lowercase, non-`[a-z0-9]` runs become `-`, trim `-`. Returns `""` for input without letters or digits;
  - `searchKey(s: string): string`: `toSlug`-style accent stripping and lowercasing, but keeps spaces (single space) instead of `-`. Used for JS-side matching;
  - `cleanUrl(url: string): string | null`: `null` if not http(s); otherwise drops `fbclid`, `igshid` and `utm_*` params.

- [ ] **Step 1: Write the failing tests:**
  - `normalizeName("  Gürgel  ")` === `"Gürgel"` and is `===` to `"Gürgel".normalize("NFC")`;
  - `toSlug("Zagüaraz")` === `"zaguaraz"`;
  - `toSlug("A Porta Maldita")` === `"a-porta-maldita"`;
  - `toSlug("Casa 300 Noise")` === `"casa-300-noise"`;
  - `toSlug("Bar & Lanches d'Água")` === `"bar-lanches-d-agua"`;
  - `toSlug("🎸🎸")` === `""`;
  - `searchKey("GÜRGEL")` === `searchKey("gurgel")`;
  - `cleanUrl("https://linktr.ee/x?fbclid=abc&utm_source=ig")` === `"https://linktr.ee/x"`;
  - `cleanUrl("javascript:alert(1)")` === `null`.
- [ ] **Step 2:** Run `npx vitest run tests/unit/text.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement the four functions in `src/lib/text.ts`.
- [ ] **Step 4:** Run the tests. Expected: PASS. Commit `feat: text normalization helpers`.

### Task 3: Dates and event status

**Files:**

- Create: `src/lib/dates.ts`
- Test: `tests/unit/dates.test.ts`

**Interfaces:**

- Produces:
  - `TZ = "America/Sao_Paulo"`;
  - `dayKey(d: Date): string`: `YYYY-MM-DD` in São Paulo;
  - `dayLabel(d: Date, now: Date): string`: `"Hoje"`, `"Amanhã"` or e.g. `"sábado, 29 de novembro"`;
  - `formatShowDateTime(d: Date): string`: e.g. `"sexta, 28 de novembro, 21h"`, with minutes only if non-zero: `"21h30"`;
  - `type EventStatus = "upcoming" | "past" | "canceled"`;
  - `eventStatus(e: { starts_at: string; canceled_at: string | null }, now: Date): EventStatus`.

- [ ] **Step 1: Write the failing tests** (build `Date`s from ISO strings with `-03:00` offsets):
  - `dayKey(new Date("2026-11-29T00:30:00-03:00"))` === `"2026-11-29"`;
  - `dayKey(new Date("2026-11-28T23:59:00-03:00"))` === `"2026-11-28"`;
  - with `now = 2026-11-28T23:00-03:00`: `dayLabel(2026-11-29T00:30-03:00, now)` === `"Amanhã"`, and `dayLabel(2026-11-28T21:00-03:00, now)` === `"Hoje"`;
  - `formatShowDateTime(new Date("2026-11-28T21:00:00-03:00"))` === `"sexta, 28 de novembro, 21h"`;
  - `formatShowDateTime(new Date("2026-11-28T21:30:00-03:00"))` ends with `"21h30"`;
  - `eventStatus({starts_at: "2026-11-01T21:00:00-03:00", canceled_at: "2026-10-30T10:00:00-03:00"}, now)` === `"canceled"`;
  - same event with `canceled_at: null` === `"past"`;
  - a future event === `"upcoming"`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement with `Intl.DateTimeFormat("pt-BR", { timeZone: TZ, ... })`. Strip the `"-feira"` suffix so "sexta-feira" becomes "sexta".
- [ ] **Step 4:** Run. Expected: PASS. Commit `feat: São Paulo date helpers and event status`.

### Task 4: Database schema and RLS

**Files:**

- Create: `supabase/config.toml` (`npx supabase init`), `supabase/migrations/0001_schema.sql`, `supabase/migrations/0002_rls.sql`, `src/lib/db/types.ts` (generated), `src/lib/supabase/server.ts`, `src/lib/supabase/admin.ts`, `src/lib/supabase/browser.ts`
- Test: `tests/db/rls.test.ts`, `tests/db/search.test.ts`

**Interfaces:**

- Produces:
  - **Tables per spec §7.2**, with:
    - `id uuid default gen_random_uuid()`;
    - `slug text unique not null`;
    - `status`/`review_status` as `text check (… in ('pending','approved','rejected'))`, default `'pending'`;
    - `source` check in `('sheet','submission','admin')`;
    - `event_bands` primary key `(event_id, band_id)`;
    - a trigger that rejects a 21st row per event;
    - `venues.state text not null default 'SP'`.
  - **Search:**
    - extension `unaccent`;
    - an immutable SQL wrapper `public.f_unaccent(text)`, needed because `unaccent` is not immutable;
    - generated column `search_name text generated always as (lower(f_unaccent(name))) stored` on `venues` and `bands`, with a trigram or btree index.
  - **RPC** `search_bands(q text) returns setof bands`: approved bands whose `search_name` or any alias (same normalization) contains `lower(f_unaccent(q))`, limit 20.
  - **Admin check:** `public.is_admin() returns boolean`, `security definer`. True if `auth.jwt()->>'email'` exists in `admins`.
  - **Policies:**
    - anon/authenticated `select` approved venues/bands, and events where `review_status = 'approved'`;
    - admins `select`/`insert`/`update`/`delete` on all tables;
    - `admins`: select only `is_admin()`;
    - no anon insert anywhere.
  - **Clients:**
    - `createServerClient()` in `server.ts`: anon key, cookie-aware via `@supabase/ssr`, for admin pages;
    - `createPublicClient()` in `server.ts`: anon, no cookies, for static pages;
    - `createAdminClient()` in `admin.ts`: service role, `server-only`.

- [ ] **Step 1:** `npx supabase init && npx supabase start`. Commit config.
- [ ] **Step 2: Write the failing DB tests:**
  - **`rls.test.ts`** (seed fixtures with the service role, read with the anon key):
    - anon sees an approved venue and does not see a pending one;
    - anon does not see a pending event;
    - anon `insert into events` errors;
    - anon `select * from admins` returns 0 rows;
    - a signed-in non-admin JWT cannot `update venues`.
  - **`search.test.ts`:**
    - `search_bands('gurgel')` returns `Gürgel`;
    - `search_bands('GÜRG')` returns it too;
    - a pending band is not returned;
    - a band with alias `"Zaguaraz"` is found by `'zagua'`.
- [ ] **Step 3:** Run `npx vitest run tests/db`. Expected: FAIL.
- [ ] **Step 4:** Write both migrations; `npx supabase db reset`; `npx supabase gen types typescript --local > src/lib/db/types.ts`; create the three client factories.
- [ ] **Step 5:** Run. Expected: PASS. Commit `feat: schema, RLS and accent-insensitive search`.

### Task 5: Seed venues and bands

**Files:**

- Create: `data/newsletter-venues.json`, `src/lib/regions.ts`, `src/lib/seed/nova-cena.ts`, `src/lib/seed/merge.ts`, `scripts/seed.ts`
- Test: `tests/unit/seed.test.ts`

**Interfaces:**

- Consumes: `normalizeName`, `toSlug`, `searchKey`, `cleanUrl` (Task 2); `createAdminClient` (Task 4).
- Produces:
  - `REGIONS_BY_LABEL`: CSV "Região ou cidade" → `{ region: string; city: string; state: "SP" } | null`.
    - Region ids, which are also the map `<g>` ids minus `region-`: `centro`, `zona-oeste`, `zona-norte`, `zona-sul`, `zona-leste`, `osasco`, `taboao-da-serra`, `embu-das-artes`, `santo-andre`, `sao-bernardo-do-campo`, `sao-caetano-do-sul`, `diadema`, `maua`, `guarulhos`, `ferraz-de-vasconcelos`, `poa`, `suzano`, `mogi-das-cruzes`.
    - Lookup uses `searchKey`, so "Zona oeste" works.
    - `"Alto Tietê"` → `null`.
  - `type BandSeed = { name; founded_year: number | null; instagram: string | null; listen_url: string | null; spotify_id: string | null }`.
  - `type VenueSeed = { name; region: string | null; city: string | null; state: "SP"; instagram: string | null }`.
  - `parseNovaCena(csv: string): { bands: BandSeed[]; venues: VenueSeed[] }`:
    - band columns 0, 2, 3, 4; venue columns 7, 8, 9; column 1 (`Estilo`) ignored;
    - skip empty names; strip a BOM;
    - `spotify_id` extracted from `open.spotify.com/.../artist/<id>`.
  - `mergeVenueSeeds(csv: VenueSeed[], newsletter: VenueSeed[]): VenueSeed[]`: dedupe by `searchKey(name)`; CSV wins on conflicts; newsletter-only venues are added.
  - `scripts/seed.ts`:
    - upserts by `slug`, with `status = 'approved'` and `map_x`/`map_y` null;
    - prints a report: venues with `region = null` (needs manual city) and slug collisions.

- [ ] **Step 1:** Transcribe `data/newsletter-venues.json` from page 2 of `assets/Mapa de Casas de Show - A Newsletter da Música.pdf`: `[{ "n": 1, "name": "...", "region": "zona-oeste" | ... }]`, 44 entries, `region` estimated from the map. **Ask Caique to check the spelling** before seeding; the drawn lettering is hard to read.
- [ ] **Step 2: Write the failing tests** (use a small inline CSV fixture copied from the real header plus 3 rows, including one with a BOM and one `fbclid` link):
  - `parseNovaCena(fixture).bands[0]` equals `{ name: "Schlop", founded_year: 2023, instagram: "https://www.instagram.com/schlop.sp/", listen_url: "https://open.spotify.com/intl-pt/artist/79wIoOmoDYCqSQkBgVtWPw", spotify_id: "79wIoOmoDYCqSQkBgVtWPw" }`;
  - the Linktree link comes back without `fbclid`;
  - the result has no `style`/`Estilo` key;
  - `REGIONS_BY_LABEL` lookups: `"Zona oeste"` → `zona-oeste`/São Paulo; `"Mogi das Cruzes"` → `mogi-das-cruzes`/Mogi das Cruzes; `"Alto Tietê"` → `null`;
  - `mergeVenueSeeds([{name:"Fffront",...}], [{name:"FFFRONT",...},{name:"Bolor",...}])` has length 2.
  - Plus a test on the real file: `parseNovaCena(readFileSync("assets/Nova cena BR - SP.csv"))` → 260 bands, 93 venues.
- [ ] **Step 3:** Run. Expected: FAIL.
- [ ] **Step 4:** Implement. Use a CSV parser that handles quoted multiline fields (`csv-parse/sync`). Run `npx tsx scripts/seed.ts` against local Supabase.
- [ ] **Step 5:** Run the tests. Expected: PASS. Check the seed report and list the `region = null` venues for Caique. Commit `feat: seed venues and bands from CSV and newsletter`.

### Task 6: Map art (drafted SVG with wobble)

**Files:**

- Create: `src/components/map/regions.ts`, `src/components/map/wobble.ts`, `src/components/map/MapArt.tsx`, map styles in `src/styles/theme.css`
- Test: `tests/unit/wobble.test.ts`, `tests/e2e/map-art.spec.ts`

**Interfaces:**

- Produces:
  - `VIEWBOX = { w: 360, h: 640 }` (portrait);
  - `type Region = { id: string; label: string; outline: [number, number][]; labelAt: [number, number] }`, with `id` from the Task 5 region list;
  - `REGIONS: Region[]`: 18 regions laid out per §4. Zona Oeste is the largest shape; the Alto Tietê chain curls along the east/bottom edge; outlying cities are small blobs;
  - `wobblyPath(points: [number, number][], seed: number, amp?: number): string`: a closed smooth path (Catmull-Rom → cubic Bézier). Each point is offset by a deterministic pseudo-random amount ≤ `amp` (default 2.5 viewBox units), from a seeded PRNG (mulberry32);
  - `<MapArt>`: a server component rendering `<svg viewBox="0 0 360 640" role="img" aria-label="Mapa ilustrado da Grande São Paulo">`. Per region it renders `<g id="region-{id}">` with 3 `<path class="wobble wobble-{0|1|2}">` (seeds 1–3) and a `<text>` label. It is decorative art only; pins are HTML buttons layered on top (Task 8).

- [ ] **Step 1: Write the failing unit tests:**
  - `wobblyPath(square, 1) === wobblyPath(square, 1)`;
  - `wobblyPath(square, 1) !== wobblyPath(square, 2)`;
  - every coordinate parsed from the output is within `amp` of its source point, or of the segment between neighbors for control points (tolerance `amp * 2`);
  - the output starts with `M` and ends with `Z`.
- [ ] **Step 2: Write the failing e2e tests** (`map-art.spec.ts`, on a temporary `/dev/map` page that renders `<MapArt/>` and 4 labelled test dots, excluded from production via `notFound()` when `NODE_ENV === 'production'`):
  - the SVG `outerHTML` length is < 30 000;
  - with `reducedMotion: 'reduce'`, `getComputedStyle(path).animationName === 'none'`;
  - without it, `.wobble-1` has a non-`none` animation;
  - all 18 `#region-*` groups exist.
- [ ] **Step 3:** Run both. Expected: FAIL.
- [ ] **Step 4:** Implement.
  - **CSS:** `.wobble` paths use `stroke: var(--ink); fill: none; stroke-width: 2.5; stroke-linecap: round`.
  - **Keyframes:** one keyframe set toggles `visibility` so that exactly one of the three variants is visible at a time. Duration `0.5s`, `steps(1)` per variant offset (≈6 fps).
  - **Reduced motion:** `@media (prefers-reduced-motion: reduce)` sets `animation: none` and shows only `.wobble-0`.
  - **Labels:** `font-family: var(--font-display)`; `fill: var(--ink)`.
- [ ] **Step 5:** Run. Expected: PASS. Screenshot `/dev/map` at 360×640 in both themes and **show Caique for review** (spec §4: Caique adjusts). Apply his changes to `REGIONS` before moving on. Commit `feat: hand-drawn wobbly map art`.

### Task 7: Public data queries

**Files:**

- Create: `src/lib/db/queries.ts`
- Test: `tests/db/queries.test.ts`

**Interfaces:**

- Consumes: `createPublicClient` (Task 4), `eventStatus` (Task 3).
- Produces (all `server-only`):
  - **Types:**
    - `type PublicVenue = { id; slug; name; neighborhood; region; city; map_x: number | null; map_y: number | null; lat; lng; address; instagram }`;
    - `type PublicShow = { id; venue_id; starts_at: string; canceled_at: string | null; title: string | null; ticket_url; is_free; price_min; price_max; bands: { slug; name }[] }`, where bands are approved only, ordered by `position`.
  - **Queries:**
    - `getHomeData(now: Date): Promise<{ venues: PublicVenue[]; shows: PublicShow[] }>`: all approved venues, plus approved shows with `starts_at >= start of today in SP` (canceled included, so they can be shown as canceled);
    - `getVenuePage(slug: string): Promise<{ venue: PublicVenue; upcoming: PublicShow[]; past: PublicShow[] } | null>`;
    - `getBandPage(slug: string): Promise<{ band: PublicBand; upcoming: PublicShow[]; past: PublicShow[]; venues: PublicVenue[] } | null>`, where `PublicBand = { slug; name; founded_year; instagram; listen_url; lastfm_url }`;
    - `getBandIndex(): Promise<{ slug: string; name: string; aliases: string[] }[]>`.

- [ ] **Step 1: Write the failing tests** (fixtures inserted with the service role):
  - `getHomeData` excludes a show from yesterday, includes a canceled future show, and excludes a show at a pending venue;
  - `getVenuePage("x").past` is ordered newest first and `upcoming` oldest first;
  - `getBandPage` for a pending band → `null`;
  - a show with one approved and one pending band lists only the approved band.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement with Supabase selects and embedded relations (`event_bands(position, bands(slug,name,status))`), filtering pending bands in code.
- [ ] **Step 4:** Run. Expected: PASS. Commit `feat: public read queries`.

### Task 8: Home map with pins and venue panel

**Files:**

- Create: `src/components/map/VenueMap.tsx` (client), `src/components/map/Pin.tsx`, `src/components/venue/VenuePanel.tsx` (client), `src/components/venue/ShowList.tsx`
- Modify: `src/app/page.tsx`
- Test: `tests/e2e/home-map.spec.ts`

**Interfaces:**

- Consumes: `getHomeData`, `PublicVenue`, `PublicShow` (Task 7); `MapArt` (Task 6); `formatShowDateTime`, `eventStatus` (Task 3).
- Produces:
  - `<VenueMap venues shows highlightedVenueIds?: Set<string> />`: reads and writes `?venue=<slug>` with `useSearchParams` + `router.replace` (no scroll);
  - `<ShowList shows />`: reused by the agenda and the venue/band pages. Each item shows date/time, band links (`/bandas/<slug>`), a ticket link (`target="_blank" rel="noopener"`, accessible name `"Ingressos para <bandas>"`), and "cancelado" styling plus text when canceled;
  - `src/app/page.tsx`: `export const revalidate = 86400`.

- [ ] **Step 1: Write the failing e2e tests** (seed fixture: 3 venues with positions, one without; shows for 2 venues):
  - venues with null `map_x` are not rendered as pins;
  - each pin is a `<button>` named like `"Casa Rockambole, 2 shows"`;
  - pins for venues with 0 upcoming shows have `data-empty` and reduced opacity;
  - **[mobile]** tapping a pin opens the sheet in **peek** (`data-snap="peek"`) showing the venue name and the next show only; the URL has `?venue=<slug>`; focus is on the panel heading; the selected pin has `data-active` and its dot's computed `background-color` equals `--active`;
  - **[mobile]** pressing the "Ver mais" button (or dragging up) sets `data-snap="expanded"` and lists all shows plus "Abrir no Google Maps" (href starts with `https://www.google.com/maps/search/?api=1&query=`; query is `lat,lng` when set, else `address`, else `"<name>, <city>, SP"`; seeded venues have none of lat/lng/address, which the admin can fill in Task 13's `updateVenue`);
  - **[mobile]** tapping another pin swaps the content without closing; the pin's bounding box does not intersect the sheet's;
  - Esc and the close button (`"Fechar"`) close the panel, remove `?venue`, and return focus to the pin;
  - loading `/?venue=<slug>` opens that panel directly;
  - **[desktop]** the panel is an `<aside>` beside the map, not a drawer;
  - at 360×640, pin centers are ≥ 24px apart;
  - axe passes with the panel open in both themes.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - **Pins:** `<VenueMap>` renders `<MapArt/>` inside a `position: relative` wrapper with `aspect-ratio: 360 / 640`. Each pin is an HTML `<button>`, 44×44px, absolutely positioned at `left: map_x%`, `top: map_y%` and translated `-50%,-50%`. Inside it, a 12px round dot (`background: var(--ink)`).
  - **Active pin:** `--active` fill, scale 1.4, a 2px ink outline ring, and a one-shot wobble keyframe (skipped under reduced motion).
  - **Mobile sheet** uses UI SDK `Drawer`. If `Drawer` has no snap points, implement two heights with a `data-snap` attribute and a toggle button; drag is optional.
  - **Pan into view:** when the selected pin would sit under the sheet, scroll the map container so the pin is in the visible area. Use `scrollIntoView({ block: 'center' })` on the pin within a scrollable map wrapper.
- [ ] **Step 4:** Run. Expected: PASS. Run `next build` and check the first-load JS for `/` is < 150 KB. Commit `feat: map pins and Google-Maps-style venue panel`.

### Task 9: Agenda (mobile tabs, desktop side-by-side)

**Files:**

- Create: `src/components/agenda/Agenda.tsx` (client)
- Modify: `src/app/page.tsx`
- Test: `tests/e2e/agenda.spec.ts`

**Interfaces:**

- Consumes: `getHomeData` (Task 7), `ShowList` and `VenueMap` with `highlightedVenueIds` (Task 8), `dayKey`, `dayLabel` (Task 3).
- Produces:
  - `?view=agenda|mapa` (mobile tab, default `mapa`);
  - `?date=YYYY-MM-DD` (selected day; default: none, which shows groups "Hoje", "Amanhã", then later dates).

- [ ] **Step 1: Write the failing e2e tests** (fixture: shows today 21h, tomorrow 00:30, and in 5 days, with "today" injected via `page.clock.setFixedTime("2026-11-28T15:00:00-03:00")`):
  - **[mobile]** tabs `Mapa`/`Agenda` (UI SDK `Tabs`, role `tab`) switch full-screen views; `?view=agenda` opens the Agenda tab;
  - groups render headings `"Hoje"`, `"Amanhã"` and `"quarta, 3 de dezembro"`, with the 00:30 show under `"Amanhã"`;
  - picking a date in the date picker sets `?date=` and shows only that day; an empty day shows `"Nenhum show nesse dia"`;
  - **[desktop]** map and agenda are visible together; with `?date=` set, the pins of venues with shows that day have `data-active`;
  - **[mobile]** no pin has `data-active` because of a date;
  - axe passes on both views in both themes.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Layout: CSS grid `1fr 400px` at ≥ 1024px with both views shown; below that, only the active tab panel. Date picker: UI SDK `Date Picker`, with `pt-BR` locale and weeks starting on Sunday.
- [ ] **Step 4:** Run. Expected: PASS. Commit `feat: agenda with date groups and date highlight`.

### Task 10: Venue pages, band search, band pages, SEO

**Files:**

- Create: `src/app/casas/[slug]/page.tsx`, `src/app/bandas/page.tsx`, `src/components/bands/BandSearch.tsx` (client), `src/app/bandas/[slug]/page.tsx`, `src/app/sitemap.ts`, `src/app/robots.ts`, `src/lib/seo.ts`
- Test: `tests/e2e/pages.spec.ts`, `tests/unit/seo.test.ts`

**Interfaces:**

- Consumes: `getVenuePage`, `getBandPage`, `getBandIndex` (Task 7); `ShowList`, `VenueMap` (Task 8); `searchKey` (Task 2).
- Produces:
  - `musicEventJsonLd(show: PublicShow, venue: PublicVenue): object`: schema.org `MusicEvent` with `name`, `startDate` (ISO with offset), `location.name`, `location.address.addressLocality = city`, `performer[]` (`MusicGroup`), `eventStatus` (`EventCancelled` when canceled), and `offers.url` when there's a ticket URL;
  - all slug pages use `generateStaticParams` + `revalidate = 86400`, and `notFound()` for unknown or pending slugs.

- [ ] **Step 1: Write the failing tests:**
  - **unit:** `musicEventJsonLd` for a canceled show has `eventStatus: "https://schema.org/EventCancelled"`, and `startDate` ends with `-03:00`.
  - **e2e:**
    - `/bandas` with the query `"gurgel"` lists "Gürgel" (client-side filter over `getBandIndex` using `searchKey`, matching name and aliases); an unknown query shows `"Nenhuma banda encontrada"`;
    - `/bandas/<slug>` shows upcoming then past shows, a Last.fm link only when `lastfm_url` is set, and a map where the band's upcoming venues have `data-active`;
    - `/casas/<slug>` lists upcoming and past shows plus a link back to `/?venue=<slug>`;
    - both pages contain a `script[type="application/ld+json"]`;
    - `/sitemap.xml` lists approved venue and band slugs and no pending ones;
    - `/admin` is disallowed in `robots.txt`;
    - **tricky names end to end** (spec §7.2): approved bands named `"Gürgel"`, `"Bar & Lanches d'Água"` and `"Banda 🎸"` (decomposed `u+¨` in the insert for the first) each get a working page at their slug (`gurgel`, `bar-lanches-d-agua`, `banda`, with collisions suffixed `-2`), show their name exactly as stored, and are found by `/bandas` searches `"gurgel"`, `"agua"` and `"banda"`;
    - axe passes in both themes.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Open Graph: `generateMetadata` with title and description, e.g. `"Gürgel – próximos shows | Mapa dos Shows da Cena"`. No custom OG images in v1.
- [ ] **Step 4:** Run. Expected: PASS. Commit `feat: venue and band pages, band search, SEO`.

### Task 11: Admin login (Google) and gate

**Files:**

- Create: `src/lib/auth/admin.ts`, `src/app/admin/login/page.tsx`, `src/app/auth/callback/route.ts`, `src/app/admin/layout.tsx`, `src/app/admin/sem-acesso/page.tsx`, `src/middleware.ts` (session refresh for `/admin` only)
- Test: `tests/db/admin-gate.test.ts`, `tests/e2e/admin-gate.spec.ts`

**Interfaces:**

- Consumes: `createServerClient` (Task 4), `is_admin()` (Task 4).
- Produces:
  - `requireAdmin(): Promise<{ email: string }>`:
    - redirects to `/admin/login` without a session;
    - redirects to `/admin/sem-acesso` when the session's email is not in `admins`;
    - it's the first line of every admin page and admin server action;
  - `isAdminSession(): Promise<boolean>`: same check, no redirect (used by the submission form in Task 12).

- [ ] **Step 1 [GUIDED]: Supabase cloud project + Google login.** Walk Caique through:
  1. **Supabase project:** what an organization, a project and a region are (pick São Paulo `sa-east-1`); where the project URL and the anon/service-role keys live, and which key is secret and why; `npx supabase login` + `npx supabase link`; `npx supabase db push` to apply the migrations and see the tables in the dashboard.
  2. **Google Cloud:**
     - create a project;
     - set up the OAuth consent screen: External, app name "Mapa dos Shows da Cena", scopes `openid email profile`, Caique's email as a test user, and what "Testing" vs "In production" status means;
     - create an OAuth client ID (Web) with redirect URIs `https://<project-ref>.supabase.co/auth/v1/callback` and `http://127.0.0.1:54321/auth/v1/callback` (local);
     - explain what the client ID and secret are.
  3. **Supabase Auth:** enable the Google provider (paste the client ID/secret in the dashboard) and set the Site URL and redirect allowlist (`http://localhost:3000/**` now; the production domain in Task 14). For local dev, add `[auth.external.google]` to `supabase/config.toml`, reading `env(SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID)` and the secret from `.env.local`.
  4. **Admin row:** run `insert into admins(email) values ('<your Google email>')` in the SQL editor, locally and in the cloud. Explain RLS and `is_admin()` while there.
  5. **Verify together:** log in with Google locally and reach `/admin`. Then write `docs/setup/supabase.md` and `docs/setup/google-oauth.md`.
- [ ] **Step 2: Write the failing tests:**
  - **db:** with a JWT whose email is in `admins`, `is_admin()` is true; with another email it is false.
  - **e2e:**
    - `/admin` without a session redirects to `/admin/login`, which shows the button `"Entrar com Google"`;
    - with a session cookie for a non-admin test user (created via the local Supabase admin API with an email/password user; test-only), `/admin` redirects to `/admin/sem-acesso`;
    - every `/admin` response has `X-Robots-Tag: noindex` or a `<meta name="robots" content="noindex">`.
- [ ] **Step 3:** Run. Expected: FAIL.
- [ ] **Step 4:** Implement with `supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: <origin>/auth/callback?next=/admin } })`. The callback exchanges the code for a session.
- [ ] **Step 5:** Run. Expected: PASS. Commit `feat: Google admin login gated by admins table`.

### Task 12: Public submission form

**Files:**

- Create: `supabase/migrations/0003_submissions.sql`, `src/lib/submissions/schema.ts`, `src/lib/submissions/turnstile.ts`, `src/lib/submissions/rate-limit.ts`, `src/app/enviar/page.tsx`, `src/app/enviar/actions.ts`, `src/components/submit/SubmitForm.tsx` (client)
- Test: `tests/unit/submission-schema.test.ts`, `tests/db/submit-action.test.ts`, `tests/e2e/submit.spec.ts`

**Interfaces:**

- Consumes: `normalizeName`, `toSlug`, `cleanUrl` (Task 2); `createAdminClient` (Task 4); `isAdminSession` (Task 11).
- Produces:
  - **Table** `submission_log(id, ip_hash text, created_at timestamptz default now())`, with no anon access.
  - **Schema** `submissionSchema` (Zod):
    - `venue`: `{ kind: "existing", id: uuid } | { kind: "new", name: 1..80, region: one of the Task 5 ids, instagram?: url }`;
    - `date`: `YYYY-MM-DD`; `time`: `HH:MM`;
    - `bands`: 1..20 items of `{ kind: "existing", id } | { kind: "new", name: 1..80 }`;
    - `ticket_url?`: `cleanUrl` must be non-null; `price_min?`, `price_max?` ≥ 0 with `min ≤ max`; `is_free?`;
    - `turnstileToken`: string.
  - `verifyTurnstile(token: string, ip: string | null): Promise<boolean>`: POST to `https://challenges.cloudflare.com/turnstile/v0/siteverify`.
  - `checkRateLimit(ipHash: string): Promise<boolean>`: max **5 submissions per hour** per `ip_hash`, where `ip_hash = sha256(ip + REVALIDATE_SECRET)`.
  - `submitEvent(input: unknown): Promise<{ ok: true; status: "pending" | "approved" } | { ok: false; errors: Record<string, string> }>`:
    1. validate input;
    2. check the captcha (skipped for admins);
    3. check the rate limit (skipped for admins);
    4. resolve "new" bands/venues: first look them up by `searchKey`-equivalent (`search_name = lower(f_unaccent(name))`), and only insert a `pending` row when there's no match;
    5. insert the event with `starts_at` built from date + time in `America/Sao_Paulo`, plus `event_bands` with `position` = order given;
    6. `source = 'admin'` + `review_status = 'approved'` when `isAdminSession()`, else `'submission'` + `'pending'`.

- [ ] **Step 1: Write the failing tests:**
  - **unit:**
    - 21 bands → error on `bands` with message `"Máximo de 20 bandas por show"`;
    - `price_min: 50, price_max: 20` → error;
    - `ticket_url: "javascript:x"` → error.
  - **db** (Turnstile mocked):
    - a valid submission with an existing venue creates a pending event with `starts_at = 2026-12-05T21:00:00-03:00` for date `2026-12-05`, time `21:00`;
    - a new band `"gurgel"` when `"Gürgel"` exists reuses the existing band, so no new row;
    - a new band `"Banda Nova"` creates a band with `status = 'pending'` and slug `banda-nova`;
    - a 6th submission in an hour from the same IP hash returns `ok: false`;
    - a failed captcha returns `ok: false` and writes nothing;
    - with an admin session, the event is `approved` and `source = 'admin'`.
  - **e2e** `/enviar`:
    - all fields have visible labels;
    - the bands combobox (UI SDK `Combobox`, multi) refuses a 21st selection and announces `"Máximo de 20 bandas por show"` in a live region;
    - typing an unknown band offers `"Adicionar \"<nome>\" como banda nova"`;
    - picking "Minha casa não está na lista" shows the new-venue fields;
    - after submitting (Turnstile test site key `1x00000000000000000000AA`), a toast says `"Recebido! Vai aparecer depois da aprovação."`;
    - axe passes.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Date: UI SDK `Date Picker`; time: UI SDK `Time Input` (check that it's usable with TalkBack; if not, fall back to `<input type="time">` and note why). The client calls the action and maps `errors` to `Field` error messages.
- [ ] **Step 4:** Run. Expected: PASS. Commit `feat: public event submission with approval`.

### Task 13: Admin queues, editing and dot placement

**Files:**

- Create: `src/app/admin/page.tsx` (queues), `src/app/admin/eventos/[id]/page.tsx`, `src/app/admin/bandas/[id]/page.tsx`, `src/app/admin/casas/[id]/page.tsx`, `src/app/admin/actions.ts`, `src/components/admin/PlacementTool.tsx` (client), `src/lib/revalidate.ts`
- Test: `tests/db/admin-actions.test.ts`, `tests/e2e/admin.spec.ts`

**Interfaces:**

- Consumes: `requireAdmin` (Task 11); `MapArt`, `Pin` (Tasks 6, 8); `createServerClient` (Task 4, so RLS applies as the admin user).
- Produces:
  - `revalidateAll(): void`: `revalidatePath("/", "layout")`.
  - **Admin actions** (each calls `requireAdmin()` first, then `revalidateAll()` on success):
    - `reviewEvent(id, decision: "approved" | "rejected")`: refuses approval with `"Aprove a casa antes do show"` when the venue is not approved, or `"Aprove as bandas antes do show"` when any band is pending. Sets `reviewed_by` (admin email) and `reviewed_at`;
    - `updateEvent(id, input)`: same Zod schema as Task 12, minus the captcha;
    - `cancelEvent(id)` / `uncancelEvent(id)`;
    - `reviewBand(id, decision)` / `updateBand(id, { name, instagram, listen_url, lastfm_url, aliases: string[] })`;
    - `reviewVenue(id, decision)`: refuses approval when `map_x` is null (`"Posicione a casa no mapa antes de aprovar"`);
    - `updateVenue(id, { name, neighborhood, region, city, state, instagram, website, address, lat, lng, aliases: string[] })`;
    - `setVenuePosition(id, x: number, y: number)`: `0 ≤ x,y ≤ 100`, rounded to 2 decimals;
    - `resolveUnmatchedVenue(name, venueId)`: adds a `venue_aliases` row and deletes the `unmatched_venues` row.
  - `/admin`: sections "Shows pendentes", "Bandas pendentes", "Casas pendentes", "Casas sem posição" (approved venues with null `map_x`, i.e. the seeded ones), and "Nomes não reconhecidos" (from `unmatched_venues`).

- [ ] **Step 1: Write the failing tests:**
  - **db:**
    - `reviewEvent` on an event at a pending venue returns the error and leaves it pending;
    - approving sets `reviewed_by` to the admin email;
    - `setVenuePosition(id, 120, 5)` errors;
    - a non-admin session calling any action is redirected and the row is unchanged (RLS double check);
    - `updateBand` with `lastfm_url: "https://www.last.fm/music/G%C3%BCrgel"` stores it unchanged.
  - **e2e:**
    - clicking the map in `PlacementTool` at 25%/50% of its box shows a preview dot there and, after "Salvar posição", the venue shows on `/` at that position;
    - the placement tool is keyboard operable: arrow keys move the preview by 0.5%, Enter saves;
    - axe passes on `/admin` pages.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected: PASS. Commit `feat: admin review queues and dot placement`.

### Task 13b: Import Caique's event spreadsheet

Caique collects upcoming shows from each venue's Instagram into a spreadsheet based on `data/events-template.csv` (created during planning). This task turns that file into events.

**Files:**

- Create: `scripts/import-events.ts`, `src/lib/import/events-csv.ts`
- Test: `tests/unit/events-csv.test.ts`, `tests/db/import-events.test.ts`

**Interfaces:**

- Consumes: `normalizeName`, `searchKey`, `cleanUrl` (Task 2); `TZ` (Task 3); `submissionSchema` field rules (Task 12); `createAdminClient` (Task 4).
- Produces:
  - **Template columns** (header row, pt-BR): `casa`, `data` (`AAAA-MM-DD`), `hora` (`HH:MM`, 24h), `bandas` (separated by `;`, in flyer order, headliner first), `ingresso_url`, `preco_min`, `preco_max`, `gratis` (`sim`/`nao`), `cancelado` (`sim`/`nao`), `fonte_url` (link to the Instagram post), `obs`.
  - `parseEventsCsv(csv: string): { rows: ImportRow[]; errors: { line: number; message: string }[] }`. Line numbers match the spreadsheet (header = 1). Messages are in pt-BR, e.g. `"linha 7: data inválida \"5/12\" (use AAAA-MM-DD)"`.
  - `npm run import:events -- <file.csv> [--apply]`:
    - **without `--apply` it's a dry run:** it prints what would be created or updated, unknown venues (listed with the closest known names), new bands, and all errors, and writes nothing;
    - **with `--apply`:** events are created as `review_status = 'approved'`, `source = 'admin'`, `source_ref = 'planilha:' + sha1(casa|data|hora)`. Re-importing the same file updates instead of duplicating. `cancelado = sim` sets `canceled_at`. New bands are created as `approved` (Caique is the admin) and listed in the output so he can check spelling. Unknown venues abort the whole run: no partial imports. If `REVALIDATE_URL` is set, it POSTs to `/api/revalidate` at the end (Task 14).

- [ ] **Step 1: Write the failing unit tests:**
  - a valid row parses to `starts_at` `2026-12-05T21:00:00-03:00` with bands `["Gürgel","Schlop"]` from `"Gürgel; Schlop"`;
  - `data "5/12"` gives an error on line 2 with the message above;
  - 21 bands gives `"Máximo de 20 bandas por show"`;
  - `gratis "sim"` with `preco_min 10` gives an error;
  - a BOM and CRLF line endings are handled (Google Sheets and Excel exports).
- [ ] **Step 2: Write the failing db tests:**
  - dry run writes nothing;
  - `--apply` twice with the same file leaves 1 event, not 2;
  - `casa "rockambole"` matches via `venue_aliases`;
  - an unknown `casa` aborts with no rows written.
- [ ] **Step 3:** Run. Expected: FAIL.
- [ ] **Step 4:** Implement. Add `"import:events": "tsx scripts/import-events.ts"` to `package.json`, and a README section "Importar shows da planilha".
- [ ] **Step 5:** Run. Expected: PASS. Commit `feat: import events from spreadsheet`.

### Task 14: Daily revalidation and deploy

**Files:**

- Create: `src/app/api/cron/daily/route.ts`, `src/app/api/revalidate/route.ts`, `vercel.json`, `README.md` (setup and deploy section)
- Test: `tests/unit/cron-route.test.ts`

**Interfaces:**

- Consumes: `revalidateAll` (Task 13).
- Produces:
  - `GET /api/cron/daily`: requires `Authorization: Bearer ${CRON_SECRET}` (Vercel cron sends it), otherwise 401; calls `revalidateAll()`;
  - `POST /api/revalidate`: requires `x-revalidate-secret: ${REVALIDATE_SECRET}`, otherwise 401 (used by the sheet sync in Task 15);
  - `vercel.json`: `{ "crons": [{ "path": "/api/cron/daily", "schedule": "5 3 * * *" }] }`, i.e. 03:05 UTC = 00:05 in São Paulo (UTC−3, no DST).

- [ ] **Step 1: Write the failing tests:** call the route handlers directly. No or wrong secret → 401 and `revalidatePath` not called (mock `next/cache`); right secret → 200 and called once.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement both routes and `vercel.json`.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5 [GUIDED]: Deploy on Vercel.** Walk Caique through:
  1. Push the repo to GitHub.
  2. Create the Vercel project from it (Hobby plan; explain the non-commercial rule).
  3. Explain Preview vs Production deployments.
  4. **Env vars**, one by one, explaining each and which environments it goes in: Supabase URL/anon key, service role key, Turnstile site/secret keys (create the Turnstile widget in the Cloudflare dashboard as part of this), `CRON_SECRET`, `REVALIDATE_SECRET` (generate with `openssl rand -hex 32`).
  5. First deploy, and how to read build logs.
  6. Add the Vercel URL to the Supabase Auth redirect allowlist and Site URL.
  7. Run `npm run seed` and `npm run import:events -- <file> --apply` against prod, and run the `admins` insert in prod.
  8. Confirm the cron appears under the Vercel project's Cron Jobs.
  9. Optional: a custom domain once Caique picks one.
  10. Write `docs/setup/vercel.md`.
      Then check together:
  - `/` loads on a real low-end Android phone over mobile data;
  - Lighthouse mobile performance ≥ 90 and accessibility 100;
  - a TalkBack pass through tapping a dot, reading the shows, and opening a ticket link;
  - Google login works on the production domain.
- [ ] **Step 6:** Commit `feat: daily midnight revalidation and deploy setup`.

### Task 15 (optional, only if Polvo Manco agrees): Sheet sync

**Files:**

- Create: `src/lib/sheet/parse.ts`, `scripts/sync-sheet.ts`, `.github/workflows/sync-sheet.yml`, migration `supabase/migrations/0004_sync_state.sql` (`sync_state(key text primary key, value jsonb)` for the last hash and missing-row counters)
- Test: `tests/unit/sheet-parse.test.ts`, `tests/db/sync.test.ts`

**Interfaces:**

- Consumes: `normalizeName`, `searchKey`, `cleanUrl` (Task 2); `TZ` (Task 3); `createAdminClient` (Task 4); `POST /api/revalidate` (Task 14).
- Produces:
  - `type SheetRow = { EVENTO; DATA; LOCAL; HORA; "VALOR (R$)"; CIDADE; INGRESSOS }`.
  - `parseSheetRow(row: SheetRow): ParsedShow[]`, where `ParsedShow = { venueName; startsAt: string; acts: string[]; isFree: boolean; priceMin: number | null; priceMax: number | null; ticketUrl: string | null; sourceRef: string }`:
    - one item per day;
    - with several times, use the first;
    - `HORA = "--"` → 20:00 with `title` noting "horário a confirmar";
    - `sourceRef = sha1(EVENTO|LOCAL|date)`.
  - `scripts/sync-sheet.ts` steps:
    1. fetch `https://docs.google.com/spreadsheets/d/1AIoSqsiZXkvLVte5mBdrZzMFJGXczAby8TN4QtnSHQo/export?format=csv&gid=0`;
    2. skip if the sha256 equals the last hash;
    3. match `LOCAL` to venues by `searchKey` against `venues.name` and `venue_aliases`; unmatched names are upserted into `unmatched_venues`;
    4. upsert matched shows by `(source='sheet', source_ref)` as `approved`. Acts become bands; unknown acts are created as `pending` bands;
    5. future sheet shows missing in 2 consecutive syncs get `canceled_at = now()`;
    6. POST `/api/revalidate` if anything changed.
  - Workflow: `schedule: cron "0 3 * * *"` (00:00 BRT, before the 00:05 Vercel cron) plus `workflow_dispatch`.

- [ ] **Step 1: Write the failing unit tests:**
  - `DATA "27 e 28/11/2026"`, `HORA "20h"` → 2 items with `startsAt` `2026-11-27T20:00:00-03:00` and `2026-11-28T20:00:00-03:00`;
  - `HORA "20h e 18h"` → 20:00;
  - `VALOR "Grátis"` → `isFree: true`, prices null;
  - `"35 a 70"` → 35/70;
  - `"--"` → all null, `isFree: false`;
  - `EVENTO "Banda A + Banda B | Banda C"` → acts `["Banda A","Banda B","Banda C"]`.
- [ ] **Step 2: Write the failing db tests:**
  - a row with `LOCAL "Rockambole"` and alias `Rockambole → Casa Rockambole` creates an approved show there;
  - an unknown `LOCAL` lands in `unmatched_venues`;
  - running twice with the same CSV changes nothing the second time;
  - a future show missing once is not canceled, and missing twice is canceled;
  - a past show missing is never canceled.
- [ ] **Step 3:** Run. Expected: FAIL.
- [ ] **Step 4:** Implement.
- [ ] **Step 5:** Run. Expected: PASS. Run once against prod and report the match rate (matched rows / total rows) to Caique. Commit `feat: optional daily Polvo Manco sheet sync`.

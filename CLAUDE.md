@AGENTS.md

# Mapa dos Shows da Cena

A mobile-first, pt-BR site with hand-drawn maps of independent music venues and their upcoming shows, for São Paulo, Rio de Janeiro and Paraná. It includes an agenda, band pages, a public submission form, and an admin area that approves submissions. Read [docs/spec.md](docs/spec.md) for the product, [docs/architecture.md](docs/architecture.md) for how it fits together, and [docs/decisions.md](docs/decisions.md) for why.

## Commands

- `npm run dev`, `npm run build`
- `npm run lint`, `npm run typecheck`, `npm test` (unit)
- `npm run test:db` (needs `npx supabase start`), `npm run test:e2e` (builds and starts the app)
- `npm run db:reset`, `npm run db:types`
- `./scripts/pull-prod-data.sh`: replaces the local database's data with production's (the owner runs it; it uses their Supabase login)

## Rules

- **Language:** UI copy is pt-BR. Code, comments and commit messages are in English.
- **Mobile first:** design and test at 360×640 first. The desktop layout starts at 1024px.
- **Accessibility (WCAG 2.2 AA)** is part of done:
  - every UI change keeps the axe e2e checks green in both color schemes;
  - interactive elements are real buttons or links with names;
  - touch targets are at least 44×44px.
- **Dates:** format and group dates only through `src/lib/dates.ts`, which uses the São Paulo time zone. Never format a raw `Date`.
- **Names:** normalize, slug and match names only through `src/lib/text.ts`. Names keep their accents; slugs are ASCII.
- **Public data:** public reads live in `src/lib/db/queries.ts` and return approved rows only.
- **Migrations:** every new table or function gets explicit `grant`s in its migration (see `20261128000002_grants.sql`). The cloud project grants nothing by default; local does, so a missing grant only fails in production.
- **Admin:** `requireAdmin()` is the first line of every admin page and admin server action. RLS checks the same `admins` table.
- **Secrets:** they live only in modules that `import "server-only"`.
- **Caching:** Next 16 Cache Components. Data is cached with `"use cache"` + `cacheLife("daily")` + `cacheTag("content")`, and invalidated with `revalidateAll()`. Do not read cookies or headers in public pages; it makes them dynamic.
- **Dependencies:** no new runtime dependency without an entry in `docs/decisions.md`. Versions are pinned exactly (`.npmrc`).
- **Performance:** keep first-load JS for `/` under 150 KB; check the `next build` output.

## Workflow

- Write the test first and watch it fail, then implement.
- Before committing, run `npm run lint && npm run typecheck && npm test` (plus `test:db` / `test:e2e` when you touched those areas).
- Use Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `test:`).
- When you choose something the spec or plan left open, add an entry to `docs/decisions.md`.

## Don't

- Don't commit anything from `assets/`: it holds third-party source material kept on the owner's machine only (the repository is public).
- Don't hand-edit `src/lib/db/types.ts`; regenerate it with `npm run db:types`.
- Don't fetch the Polvo Manco sheet from the browser.
- Don't use cloud credentials (Supabase, Google, Vercel) on the owner's behalf. Cloud setup steps are walkthroughs the owner performs.

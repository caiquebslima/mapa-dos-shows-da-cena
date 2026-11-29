# Mapa dos Shows da Cena

A hand-drawn map of independent music venues ("casas independentes") and their upcoming shows, for São Paulo, Rio de Janeiro and Paraná. Each dot is a venue; tapping one shows its shows. The site also has an agenda by date, band and venue lists, a public form to send a show, band corrections from visitors, and an admin area that reviews everything before it goes live.

The UI is in Brazilian Portuguese and built mobile-first. Live at [mapa-dos-shows-da-cena.vercel.app](https://mapa-dos-shows-da-cena.vercel.app).

Built with Next.js 16 (App Router, Cache Components), Supabase (Postgres with row-level security, Google login for admins) and Vercel.

## Requirements

- Node.js 24 (see [.nvmrc](.nvmrc); `nvm use` picks it up) and npm 11. `engine-strict` blocks installs on other versions.
- Docker, running, for the local Supabase database (`npx supabase start`).

## Local setup

```bash
nvm use
npm ci
cp .env.example .env.local      # fill in the values printed by `npx supabase start`
npx supabase start
npm run db:reset                # create the local database from supabase/migrations
npm run dev                     # http://localhost:3000
```

The local database starts empty. To work with real venues and shows, the project owner copies production's data into it with `./scripts/pull-prod-data.sh` (it needs their Supabase login). The e2e tests load their own small data set.

## Scripts

| Command                            | What it does                                                                 |
| ---------------------------------- | ---------------------------------------------------------------------------- |
| `npm run dev`                      | Dev server                                                                   |
| `npm run build`                    | Production build (also reports first-load JS size per route)                 |
| `npm run lint`                     | ESLint                                                                       |
| `npm run typecheck`                | TypeScript, no emit                                                          |
| `npm run format`                   | Prettier, writes files                                                       |
| `npm test`                         | Unit tests (Vitest, `tests/unit`)                                            |
| `npm run test:db`                  | Database tests against local Supabase (`tests/db`); wipes local data         |
| `npm run test:e2e`                 | Browser tests with accessibility checks (Playwright + axe); wipes local data |
| `npm run db:reset`                 | Recreate the local database from `supabase/migrations`                       |
| `npm run db:types`                 | Regenerate `src/lib/db/types.ts` from the local database                     |
| `npm run import:events`            | Import shows from a CSV (see below)                                          |
| `npx tsx scripts/place-venues.ts`  | Create and place venues from `data/venue-locations.json`                     |
| `node scripts/build-state-map.mjs` | Build a state's map from an IBGE shapefile                                   |
| `./scripts/pull-prod-data.sh`      | Owner only: copy production's data into the local database                   |
| `./deploy.sh`                      | Owner only: checks, cloud migrations, then `main` to GitHub (Vercel builds)  |

CI (GitHub Actions) runs lint, typecheck and unit tests on every pull request and push to `main`. Database and browser tests need Docker and a local Supabase stack, so they run locally.

## Importar shows da planilha

Collect shows in a spreadsheet with the columns of [data/events-template.csv](data/events-template.csv) (one row per show; a two-day show is two rows):

| column                    | format                           | example           |
| ------------------------- | -------------------------------- | ----------------- |
| `casa`                    | venue name as on the site        | `Casa Rockambole` |
| `data`                    | `AAAA-MM-DD`                     | `2026-12-05`      |
| `hora`                    | `HH:MM` (24h)                    | `21:00`           |
| `bandas`                  | separated by `;`, in flyer order | `Gürgel; Schlop`  |
| `ingresso_url`            | link, optional                   |                   |
| `preco_min` / `preco_max` | numbers, optional                | `20` / `40`       |
| `gratis` / `cancelado`    | `sim` or `nao`                   | `nao`             |
| `fonte_url`               | Instagram post, optional         |                   |
| `obs`                     | anything                         |                   |

Export it as CSV into `data/`, then:

```bash
npm run import:events -- data/eventos.csv
```

**Bands:** always separate them with `;`. Commas only work when no band name has one ("Querida, Faça as Malas!" would be cut in two), and "e" is never a separator, because real names contain it ("Bella e o Olmo da Bruxa").

That first run is a dry run: it writes nothing, and it lists errors by line, unknown venues (with suggestions) and new bands to double-check, one per line. New bands that look like two acts ("X e Y", "X & Y", "X + Y") are flagged; fix those rows with `;` before `--apply`. When it looks right:

```bash
npm run import:events -- data/eventos.csv --apply
```

Imported shows are published right away. Re-importing the same file updates the rows (matched by venue + date + time) instead of duplicating them.

### Against production

The data scripts (`import:events`, `scripts/place-venues.ts`, `scripts/copy-shows.ts`) read `.env.local`, the local Supabase. To run one against the cloud project, keep its settings in `.env.prod` (git-ignored) and name the file. Don't call it `.env.production.local`: Next.js loads that name in every production build, so `npm run build` and the e2e tests would point at the cloud database.

```bash
ENV_FILE=.env.prod npm run import:events -- data/eventos.csv
```

Every run starts by printing the database it writes to (`Banco: …`). `.env.prod` needs `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (the cloud **secret** key), `REVALIDATE_URL` (`https://<site>/api/revalidate`) and `REVALIDATE_SECRET` (the value set on Vercel).

## Project layout

| Path             | Contents                                                       |
| ---------------- | -------------------------------------------------------------- |
| `src/app`        | Routes (Next.js App Router)                                    |
| `src/components` | UI components, grouped by feature                              |
| `src/lib`        | Data access, states, dates, text handling, validation          |
| `src/styles`     | Theme and global CSS                                           |
| `supabase/`      | Database migrations and local config                           |
| `scripts/`       | Map builds, venue placement, imports, data copies, deploy help |
| `tests/`         | `unit`, `db` and `e2e` tests                                   |
| `data/`          | Venue coordinates and the event spreadsheet template           |
| `patches/`       | A one-line fix to a dependency, applied on install             |
| `docs/`          | Spec, architecture, decisions, plans, setup guides             |

## More docs

- [Architecture](docs/architecture.md): how the pieces fit together.
- [Decisions](docs/decisions.md): what we chose, what we gave up, when to revisit.
- [CLAUDE.md](CLAUDE.md): the project's rules (for people and AI agents alike).

## Contributing

Issues and pull requests are welcome. Before opening a pull request, run `npm run lint && npm run typecheck && npm test`, and follow the rules in [CLAUDE.md](CLAUDE.md): UI copy in Brazilian Portuguese, mobile first, WCAG 2.2 AA. Pull requests don't get access to the project's secrets, so they can't touch the production database.

## Credits

- Venue list and reference map for the first version: _A Newsletter da Música_.
- First bands and venues: the "Nova cena BR - SP" spreadsheet.
- Municipality borders: IBGE, Malha Municipal 2025.
- Venue locations and neighborhoods: © OpenStreetMap contributors, under the ODbL.
- Shows: sent by the community and reviewed before publishing.

## License

The code is under the [MIT License](LICENSE). Map borders come from IBGE and location data from OpenStreetMap, under their own terms (OpenStreetMap: ODbL, attribution required). Venue and show information belongs to the venues and the people who sent it.

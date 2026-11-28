# Mapa dos Shows da Cena

A hand-drawn map of the independent music venues ("casas independentes") of Greater São Paulo. Each dot is a venue; tapping one shows its upcoming shows. The site also has an agenda by date, band search, a public form to submit shows, and an admin area that approves submissions.

The site's UI is in Brazilian Portuguese and built mobile-first for people in their teens and 20s. The full product spec is in [docs/spec.md](docs/spec.md).

## Requirements

- Node.js 24 (see [.nvmrc](.nvmrc); `nvm use` picks it up) and npm 11. `engine-strict` blocks installs on other versions.
- Docker, running, for the local Supabase database (`npx supabase start`).

## Local setup

```bash
nvm use
npm ci
cp .env.example .env.local      # fill in the values printed by `npx supabase start`
npx supabase start
npm run db:reset                # apply migrations to the local database
npm run seed                    # load venues and bands from assets/ and data/
npm run dev                     # http://localhost:3000
```

## Scripts

| Command             | What it does                                                            |
| ------------------- | ----------------------------------------------------------------------- |
| `npm run dev`       | Dev server                                                              |
| `npm run build`     | Production build (also reports first-load JS size per route)            |
| `npm run lint`      | ESLint                                                                  |
| `npm run typecheck` | TypeScript, no emit                                                     |
| `npm run format`    | Prettier, writes files                                                  |
| `npm test`          | Unit tests (Vitest, `tests/unit`)                                       |
| `npm run test:db`   | Database tests against local Supabase (`tests/db`)                      |
| `npm run test:e2e`  | Browser tests with accessibility checks (Playwright + axe, `tests/e2e`) |
| `npm run db:reset`  | Recreate the local database from `supabase/migrations`                  |
| `npm run db:types`  | Regenerate `src/lib/db/types.ts` from the local database                |
| `npm run seed`      | Load seed venues and bands                                              |
| `./deploy.sh`       | Deploy: checks, cloud migrations, then `main` to GitHub (Vercel builds) |

CI (GitHub Actions) runs lint, typecheck and unit tests on every pull request and push to `main`. The build runs on Vercel (it reads Supabase, so it needs the project's keys). Database and browser tests need Docker and a local Supabase stack, so they run locally only for now.

## Importar shows da planilha

Collect shows in a spreadsheet with the columns of [data/events-template.csv](data/events-template.csv) (one row per show; a two-day show is two rows):

| column                    | format                                                        | example           |
| ------------------------- | ------------------------------------------------------------- | ----------------- |
| `casa`                    | venue name as in [data/venues-list.csv](data/venues-list.csv) | `Casa Rockambole` |
| `data`                    | `AAAA-MM-DD`                                                  | `2026-12-05`      |
| `hora`                    | `HH:MM` (24h)                                                 | `21:00`           |
| `bandas`                  | separated by `;`, in flyer order                              | `Gürgel; Schlop`  |
| `ingresso_url`            | link, optional                                                |                   |
| `preco_min` / `preco_max` | numbers, optional                                             | `20` / `40`       |
| `gratis` / `cancelado`    | `sim` or `nao`                                                | `nao`             |
| `fonte_url`               | Instagram post, optional                                      |                   |
| `obs`                     | anything                                                      |                   |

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

The data scripts (`seed`, `import:events`, `scripts/place-venues.ts`) read `.env.local`, the local Supabase. To run one against the cloud project, keep its settings in `.env.prod` (git-ignored) and name the file. Don't call it `.env.production.local`: Next.js loads that name in every production build, so `npm run build` and the e2e tests would point at the cloud database.

```bash
ENV_FILE=.env.prod npm run import:events -- data/eventos.csv
```

Every run starts by printing the database it writes to (`Banco: …`). `.env.prod` needs `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (the cloud **secret** key), `REVALIDATE_URL` (`https://<site>/api/revalidate`) and `REVALIDATE_SECRET` (the value set on Vercel).

## Project layout

| Path             | Contents                                                     |
| ---------------- | ------------------------------------------------------------ |
| `src/app`        | Routes (Next.js App Router)                                  |
| `src/components` | UI components, grouped by feature                            |
| `src/lib`        | Data access, dates, text handling, validation                |
| `src/styles`     | Theme and global CSS                                         |
| `supabase/`      | Database migrations and local config                         |
| `scripts/`       | Seed, import and sync scripts                                |
| `tests/`         | `unit`, `db` and `e2e` tests                                 |
| `data/`          | Hand-maintained data: venue list, event spreadsheet template |
| `assets/`        | Source material (not served)                                 |
| `docs/`          | Spec, architecture, decisions, plans, setup guides           |

## More docs

- [Architecture](docs/architecture.md): how the pieces fit together.
- [Decisions](docs/decisions.md): what we chose, what we gave up, when to revisit.
- [Implementation plan](docs/superpowers/plans/2026-11-27-mapa-dos-shows-v1.md).
- [CLAUDE.md](CLAUDE.md): rules for AI agents working in this repo.

## Credits

- Venue list and reference map: _A Newsletter da Música_.
- Bands and venues seed: the author of the "Nova cena BR - SP" spreadsheet.
- Agenda data (if the sync is enabled): Polvo Manco's "Agenda de Shows".

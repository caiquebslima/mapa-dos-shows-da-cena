# Deploy on Vercel (first deploy)

Done on 2026-11-28. Live at https://mapa-dos-shows-da-cena.vercel.app. Before this: [supabase.md](supabase.md) and [google-oauth.md](google-oauth.md).

## What runs where

- **GitHub** (private repo `caiquebslima/mapa-dos-shows-da-cena`): every push to `main` is a production deploy; other branches get preview addresses, behind Vercel's login. CI there runs lint, typecheck and unit tests only (the build needs Supabase keys).
- **Vercel** (Hobby plan, non-commercial only): builds with `next build`, serves the pages (prerendered, cached 24h), runs the server code (submissions, admin, login) and the midnight cron from `vercel.json`.
- **Supabase** (cloud project): data, auth, row security.
- **Cloudflare Turnstile**: the captcha on "Enviar show".

## 1. GitHub

```bash
gh repo create mapa-dos-shows-da-cena --private --source=. --remote=origin --push
git push -u origin main && git push -u origin feat/v1
```

Private because `assets/` holds other people's material. Default branch: `main`.

**Commit email.** On Hobby, Vercel only deploys commits whose author email belongs to a GitHub account with access ("could not be matched to a GitHub account"). Set yours before committing:

```bash
git config --global user.email "caiquebslima@gmail.com"
```

We had 42 commits with an old company email and rewrote them (`git filter-branch --env-filter …`, then `git fetch origin` before `git push --force-with-lease`, because the rewrite also changes git's record of the remote, and finally deleting `refs/original/*`). Only reasonable on a young private repo.

## 2. Turnstile

dash.cloudflare.com → Turnstile → Add widget: name `mapa-dos-shows`, mode **Managed**, hostnames `localhost` and `mapa-dos-shows-da-cena.vercel.app` (host only). Site key → `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, secret key → `TURNSTILE_SECRET_KEY`. Locally `.env.local` keeps Cloudflare's test keys.

## 3. Vercel project

vercel.com → Add New → Project → import the repo; name `mapa-dos-shows-da-cena` (sets the address); framework detected; Node comes from `engines` (24).

**Environment variables:**

| Name                             | Value                                                              | Secret |
| -------------------------------- | ------------------------------------------------------------------ | ------ |
| `NEXT_PUBLIC_SUPABASE_URL`       | `https://ieprgzijluhoycjaenhr.supabase.co`                         | no     |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`  | Supabase publishable key (`sb_publishable_…`)                      | no     |
| `SUPABASE_SERVICE_ROLE_KEY`      | Supabase secret key (`sb_secret_…`)                                | yes    |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Turnstile site key                                                 | no     |
| `TURNSTILE_SECRET_KEY`           | Turnstile secret key                                               | yes    |
| `CRON_SECRET`                    | `openssl rand -hex 32`; Vercel's cron sends it automatically       | yes    |
| `REVALIDATE_SECRET`              | `openssl rand -hex 32`; the data scripts send it                   | yes    |
| `SITE_URL`                       | `https://mapa-dos-shows-da-cena.vercel.app` (sitemap, share links) | no     |

`NEXT_PUBLIC_…` values end up in the browser code, so they must be public. Not on Vercel: `REVALIDATE_URL` (scripts only) and the `SUPABASE_AUTH_EXTERNAL_GOOGLE_…` pair (local Supabase only).

**First build failed:** `permission denied for table bands`. The cloud project grants no table privileges by default (local does), so migration `20261128000002_grants.sql` grants them explicitly. Apply migrations with `npx supabase db push --remote` **before** pushing code that needs them; a push to `main` deploys immediately.

## 4. Login on the live site

- Supabase → Authentication → **URL Configuration**: Site URL `https://mapa-dos-shows-da-cena.vercel.app`; Redirect URLs `https://mapa-dos-shows-da-cena.vercel.app/**`.
- Google Cloud: nothing new (Google only talks to Supabase's callback).
- **Sign-ups:** the first Google login of an admin is a sign-up. Turn "Allow new users to sign up" on, log in once, turn it off again; keep the Email provider off. Failed logins show "Não deu para entrar com o Google" (`signup_disabled` in the URL means this switch).

## 5. Production data

Scripts run from your machine with the cloud settings in **`.env.prod`** (git-ignored; never `.env.production.local`, which Next.js loads in every production build):

```text
NEXT_PUBLIC_SUPABASE_URL=https://ieprgzijluhoycjaenhr.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<cloud secret key>
REVALIDATE_URL=https://mapa-dos-shows-da-cena.vercel.app/api/revalidate
REVALIDATE_SECRET=<same as on Vercel>
```

In this order (each run prints `Banco: <host>` first: check it's the cloud):

```bash
ENV_FILE=.env.prod npx tsx scripts/place-venues.ts
ENV_FILE=.env.prod npm run import:events -- data/eventos-teste.csv            # dry run
ENV_FILE=.env.prod npm run import:events -- data/eventos-teste.csv --apply    # publish
```

(and the other `data/eventos-*.csv`). The first launch also ran a seed script that loaded the starting venues and bands; it was removed once production had its data (decision 49).

## Deploying after the first time

From the project root, on the branch to deploy, with everything committed:

```bash
./deploy.sh
```

It checks the repo, runs lint, types and unit tests, applies new migrations to the cloud database (`supabase db push --remote`, which lists them and asks), then, after you confirm, moves `main` to this branch and pushes it, which makes Vercel deploy. `--place-venues` also writes `data/venue-locations.json` to production first (needs `.env.prod`); `--dry-run` runs the local checks and only prints the rest.

## 6. Checks done

- Pages 200 from Vercel's cache; `/api/cron/daily` 401 without the secret; security headers present; `/admin` logged out returns only a redirect to `/admin/login`, no admin content.
- Live: 14 pins, active cities (Bauru, Santo André, Santos, Sorocaba, São Carlos), the state tiles load as you pan, sitemap with every venue and band page.
- Google login reaches `/admin`.

**Still to do:** Lighthouse (mobile), a real low-end Android phone on mobile data, a TalkBack pass, a custom domain.

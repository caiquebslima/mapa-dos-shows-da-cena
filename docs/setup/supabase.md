# Supabase (cloud project)

The production database, auth and access rules. Done on 2026-11-28; repeat these steps for a new environment.

## What it is

Supabase hosts a Postgres database with login (Auth) and row-level security (RLS) on top. Locally the same stack runs in Docker (`npx supabase start`). The cloud project is a separate copy with its own URL and keys. The migrations in `supabase/migrations/` keep the two identical.

## 1. Create the project

1. supabase.com → sign in → create an **organization** (Free plan) if asked.
2. **New project:** name `mapa-dos-shows`; **Generate** a database password and keep it in a password manager; region **South America (São Paulo)**, close to the visitors and to Vercel's server code.
3. The URL becomes `https://<project-ref>.supabase.co`. Ours: `ieprgzijluhoycjaenhr` (not a secret).

Free projects pause after about a week without database activity.

## 2. Link the repo and push the migrations

Run from the **project folder** (the prompt must show `music-venues-map`):

```bash
cd ~/dev/music-venues-map && npx supabase login
```

The browser shows a verification code; type it into the terminal.

```bash
npx supabase link --project-ref ieprgzijluhoycjaenhr
```

It asks for the database password.

```bash
npx supabase db push --remote
```

It lists the migrations and asks to confirm. The Table Editor then shows the tables, empty.

**Pitfalls we hit:**

- **Wrong folder.** `npx` offering to _install_ supabase means you're outside the project (it has its own copy). Linking from `~/dev` wrote a stray `~/dev/supabase/`; delete it and link again from the project.
- **`db push` targets the local stack by default** in CLI 3.x; the first output line says so. Always pass `--remote`.
- **Never `--include-seed`.** `supabase/seed.sql` turns on a test-only flag that lets password accounts be admins.
- **Don't run the `migration repair` it suggests** when it complains about missing migrations from the wrong folder; it would mark the local migrations as reverted.
- **After linking, local `supabase start` may fail** pulling `postgrest:<cloud version>` (e.g. v17.1 has no public image). Linking saved the cloud's service versions in `supabase/.temp/`. Delete `supabase/.temp/rest-version` (CLI cache, ignored by git) and start again; the local data is kept.

## 3. Auth settings (dashboard)

- **Authentication → Sign In / Providers → Google:** on, with the client ID and secret from [google-oauth.md](google-oauth.md).
- **Sign-ups:** "Allow new users to sign up" is project-wide, Google included: a first Google sign-in is a sign-up. With it off, the first login fails with `error_code=signup_disabled` (the login page shows "Não deu para entrar com o Google"). So: turn it **on**, have each admin sign in once (that creates their user), then turn it **off** again. Logins of existing users work with it off. Repeat for each new admin.
- **Email provider:** turn it off (Sign In / Providers → Email); admins only use Google, so nobody can create a password account.
- **URL configuration:** Site URL and redirect allowlist get the Vercel address in the deploy step ([vercel.md](vercel.md)).

## 4. Admins

Google proves who you are; `public.admins` decides who is an admin. `is_admin()` is true only for an email in that table **and** a Google sign-in. Every admin page and action, and RLS, use it.

In the SQL Editor (cloud dashboard, or local Studio at http://127.0.0.1:54323), with the Google email in lowercase:

```sql
insert into public.admins (email) values ('your.email@gmail.com');
```

Signing in with Google without that row lands on "sem acesso": the gate working, not a bug.

## Keys

Project Settings → API:

- **Project URL** and **anon key**: public. They go to the browser; RLS limits them to approved rows.
- **service_role key**: secret. It bypasses RLS. It's server-only in the app (`import "server-only"`) and goes only in Vercel's server env vars and local `.env` files, never in chat or git.

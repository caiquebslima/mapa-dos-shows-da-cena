# Google login (OAuth) for the admin area

Done on 2026-11-28. The admin area uses "Entrar com Google" through Supabase Auth.

## How it fits

1. The login button (`GoogleLoginButton`) asks Supabase to start a Google sign-in.
2. Google signs the person in and sends a one-time code back to **Supabase's callback**, `https://<project-ref>.supabase.co/auth/v1/callback` (locally `http://127.0.0.1:54321/auth/v1/callback`).
3. Supabase sends the person on to the app's `/auth/callback`, which trades the code for a session cookie and goes to `/admin`.
4. `/admin` checks `public.admins` (see [supabase.md](supabase.md)).

Google only knows Supabase's callback addresses; the app's own address is allowed in Supabase's redirect list.

## 1. Google Cloud project and consent screen

1. console.cloud.google.com → new project `mapa-dos-shows`.
2. **Google Auth Platform** (older menus: APIs & Services → OAuth consent screen) → Get started:
   - App name "Mapa dos Shows da Cena"; support and developer emails: yours.
   - Audience: **External** (not a Workspace organization).
   - Scopes: `openid`, `userinfo.email`, `userinfo.profile` only. Basic scopes need no Google review.
   - Test users: the admins' Google emails.
3. Status stays **Testing**: only test users can sign in, which is all an admin login needs. A new admin is added as a test user (or the app is published; basic scopes allow it without review). While testing, Google shows an "unverified app" notice; that's expected.

## 2. OAuth client

Google Auth Platform → Clients (or Credentials → Create credentials → OAuth client ID):

- Type **Web application**, name `mapa-dos-shows supabase`.
- **Authorized redirect URIs:**
  - `https://ieprgzijluhoycjaenhr.supabase.co/auth/v1/callback`
  - `http://127.0.0.1:54321/auth/v1/callback`
- Authorized JavaScript origins: none (this flow doesn't use them).

You get a **client ID** (`….apps.googleusercontent.com`, appears in login URLs) and a **client secret** (`GOCSPX-…`, a password: never in chat or git).

## 3. Put the keys where they're used

- **Cloud:** Supabase dashboard → Authentication → Sign In / Providers → Google: on, paste ID and secret.
- **Local:** `.env.local`:
  ```text
  SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID=…
  SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET=…
  ```
  `supabase/config.jsonc` enables Google and reads them with `env(...)`. Start the local stack with them loaded:
  ```bash
  (set -a; . ./.env.local; set +a; npx supabase stop && npx supabase start)
  ```
  `stop` keeps the local data.

## 4. Check

`http://localhost:3000/admin` → Entrar com Google → back on `/admin` with the review queues. "Sem acesso" means the Google email isn't in `public.admins` (exactly, lowercase).

The cloud login is checked after the first deploy, once the Vercel address is in Supabase's redirect list ([vercel.md](vercel.md)).

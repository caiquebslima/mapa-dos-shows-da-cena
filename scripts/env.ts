// Loads the settings scripts run with: .env.local by default (the local Supabase), or the file named in
// ENV_FILE, e.g. `ENV_FILE=.env.prod npx tsx scripts/place-venues.ts` for the cloud project. Imported first by
// every script that writes data. Prints the target, so a run against production is never a surprise.

const file = process.env.ENV_FILE ?? ".env.local";
try {
  process.loadEnvFile(file);
} catch (e) {
  // A chosen file that doesn't exist is a mistake, never a reason to fall back to the local database.
  if (process.env.ENV_FILE) throw new Error(`ENV_FILE=${file} não foi encontrado.`, { cause: e });
  // No .env.local: use the environment as it is (CI).
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!url || !process.env.SUPABASE_SERVICE_ROLE_KEY)
  throw new Error(`${file}: faltam NEXT_PUBLIC_SUPABASE_URL e/ou SUPABASE_SERVICE_ROLE_KEY.`);
console.log(`Banco: ${new URL(url).host} (${file})`);

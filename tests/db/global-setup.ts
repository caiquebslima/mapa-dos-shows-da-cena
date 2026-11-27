import { execSync } from "node:child_process";

// Reads the local Supabase URL and keys so tests and app code can use them.
export default function setup() {
  const out = execSync("npx supabase status -o env", { encoding: "utf8" });
  const env = Object.fromEntries(
    out
      .split("\n")
      .map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/))
      .filter((m): m is RegExpMatchArray => !!m)
      .map((m) => [m[1], m[2]]),
  );
  process.env.NEXT_PUBLIC_SUPABASE_URL = env.API_URL;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = env.ANON_KEY;
  process.env.SUPABASE_SERVICE_ROLE_KEY = env.SERVICE_ROLE_KEY;
  process.env.REVALIDATE_SECRET ??= "test-secret";
}

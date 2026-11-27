import { revalidateAll } from "@/lib/revalidate";
import { secretMatches } from "@/lib/secret";

// Vercel Cron calls this at 00:05 in São Paulo (vercel.json) so "Hoje"/"Amanhã" roll over at midnight.
export async function GET(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? null;
  if (!secretMatches(token, process.env.CRON_SECRET))
    return new Response("Unauthorized", { status: 401 });
  revalidateAll();
  return Response.json({ revalidated: true });
}

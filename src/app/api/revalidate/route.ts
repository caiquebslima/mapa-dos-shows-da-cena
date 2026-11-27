import { revalidateAll } from "@/lib/revalidate";
import { secretMatches } from "@/lib/secret";

// For scripts that write data outside the app (event import, sheet sync).
export async function POST(request: Request) {
  if (!secretMatches(request.headers.get("x-revalidate-secret"), process.env.REVALIDATE_SECRET))
    return new Response("Unauthorized", { status: 401 });
  revalidateAll();
  return Response.json({ revalidated: true });
}

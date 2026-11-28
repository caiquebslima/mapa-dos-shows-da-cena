import type { NextRequest } from "next/server";
import { calendarEvent, icsFile } from "@/lib/calendar";
import { cachedShowPage } from "@/lib/db/cached";
import { SITE_URL } from "@/lib/site";

// The show as a calendar file. On iPhone, iPad and Mac, opening it shows the system's
// "Add to Calendar"; Outlook and other calendar apps open it too.
export async function GET(_req: NextRequest, ctx: RouteContext<"/shows/[id]/agenda.ics">) {
  const { id } = await ctx.params;
  const data = await cachedShowPage(id);
  if (!data) return new Response("Show não encontrado", { status: 404 });
  const ics = icsFile(calendarEvent(data.show, data.venue, SITE_URL), data.show.id, new Date());
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      // inline: Safari on iOS hands calendar files straight to the "Add to Calendar" sheet.
      "Content-Disposition": `inline; filename="show-${data.show.id.slice(0, 8)}.ics"`,
    },
  });
}

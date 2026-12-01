import "server-only";
import { after } from "next/server";
import { PostHog } from "posthog-node";

/** Server-side PostHog (decision 54): events the browser can't be trusted to send (ad blockers,
 * refused tracking) and server errors. Off when NEXT_PUBLIC_POSTHOG_KEY is unset. */
const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
// One client per server instance; each call waits for its own upload (serverless functions freeze
// between requests, so nothing may sit in a queue).
const client = key ? new PostHog(key, { host: "https://us.i.posthog.com", flushAt: 1 }) : null;

export type ServerEvent =
  "submission_received" | "band_fix_received" | "item_reviewed" | "venue_deleted";

/** Sends an event after the response is out, so it never slows a form down. Visitors are anonymous
 * on the server: no person profile is made from these. */
export function trackServer(
  event: ServerEvent,
  props: Record<string, string | number | boolean | null> = {},
  // A fresh id per event: anonymous visitors aren't followed across requests on the server.
  distinctId: string = crypto.randomUUID(),
): void {
  if (!client) return;
  after(() =>
    client
      .captureImmediate({
        distinctId,
        event,
        properties: { ...props, $process_person_profile: false },
      })
      .catch(() => {}),
  );
}

/** Reports a server error and waits for the upload (called from instrumentation.ts). */
export async function reportServerError(
  error: unknown,
  props: Record<string, string>,
): Promise<void> {
  if (!client) return;
  await client
    .captureExceptionImmediate(error, {
      distinctId: crypto.randomUUID(),
      properties: { ...props, $process_person_profile: false },
    })
    .catch(() => {});
}

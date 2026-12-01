import { loadPostHog } from "@/lib/analytics";

// Start PostHog once the browser is idle, so it never competes with the map's first paint.
// Safari has no requestIdleCallback; a short timeout stands in.
if ("requestIdleCallback" in window) requestIdleCallback(() => void loadPostHog());
else setTimeout(() => void loadPostHog(), 2000);

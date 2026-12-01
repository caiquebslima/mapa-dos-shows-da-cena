import type { PostHog } from "posthog-js";
import { fromDataset, type AnalyticsEvent, type TrackProps } from "@/lib/track";
import { CARD_COLORS_FLAG, CARD_COLORS_STORAGE, cardVariant } from "@/lib/experiments";

/** PostHog (decision 52), loaded only when NEXT_PUBLIC_POSTHOG_KEY is set, after the page is idle,
 * so it never weighs on the first load. Until the visitor accepts in the consent note it runs
 * cookieless (nothing stored in the browser); accepting turns on cookies and session replay. */
let loading: Promise<PostHog | null> | undefined;

export function loadPostHog(): Promise<PostHog | null> {
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!key || typeof window === "undefined") return Promise.resolve(null);
  loading ??= import("posthog-js")
    .then(({ default: posthog }) => {
      posthog.init(key, {
        // Through our own domain (rewrites in next.config.ts), so ad blockers don't drop the events.
        api_host: "/ingest",
        ui_host: "https://us.posthog.com",
        // Includes page views on client-side navigation and page-leave events.
        defaults: "2026-08-30",
        cookieless_mode: "on_reject",
        // Uncaught errors and unhandled promise rejections go to error tracking (decision 54).
        capture_exceptions: true,
      });
      document.addEventListener("click", (e) => trackClick(e.target), { capture: true });
      posthog.onFeatureFlags(() => applyExperiments(posthog));
      return posthog;
    })
    .catch(() => null);
  return loading;
}

/** Sends an event once PostHog is loaded; does nothing when analytics is off. Never throws. */
export function track(event: AnalyticsEvent, props?: TrackProps): void {
  void loadPostHog().then((p) => p?.capture(event, props));
}

/** Applies the experiments' variants to the page (on load, when flags arrive, and when the visitor
 * changes their consent). The flag is only read for visitors who accepted: reading it records them
 * in the experiment. */
export function applyExperiments(posthog: PostHog): void {
  const consent = posthog.get_explicit_consent_status();
  const variant = cardVariant(
    consent,
    consent === "granted" ? posthog.getFeatureFlag(CARD_COLORS_FLAG) : undefined,
  );
  const root = document.documentElement;
  try {
    if (variant) {
      root.dataset.cards = variant;
      localStorage.setItem(CARD_COLORS_STORAGE, variant);
    } else {
      delete root.dataset.cards;
      localStorage.removeItem(CARD_COLORS_STORAGE);
    }
  } catch {}
}

/** Clicks on anything marked with `trackAttrs` (lib/track.ts) send its event. */
function trackClick(target: EventTarget | null) {
  const el = target instanceof Element ? target.closest<HTMLElement>("[data-track]") : null;
  const hit = el && fromDataset(el.dataset);
  if (hit) track(hit.event, hit.props);
}

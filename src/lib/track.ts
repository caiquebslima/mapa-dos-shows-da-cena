/** Product events (decision 53), shared by the browser loader (analytics.ts) and server components,
 * which mark their links with `trackAttrs` because they can't hold an onClick. */
export type AnalyticsEvent =
  | "agenda_opened"
  | "venue_opened"
  | "state_changed"
  | "show_opened"
  | "ticket_clicked"
  | "link_copied"
  | "calendar_added"
  | "directions_opened"
  | "band_link_opened"
  | "picker_search"
  | "submission_started"
  | "submission_failed";

export type TrackProps = Record<string, string | number | boolean | null | undefined>;

/** `trackAttrs("ticket_clicked", { show: id })` → `data-track="ticket_clicked" data-track-show=id`:
 * a click on that element sends the event with { show: id }. Empty values are left out. */
export function trackAttrs(event: AnalyticsEvent, props: TrackProps = {}): Record<string, string> {
  const attrs: Record<string, string> = { "data-track": event };
  for (const [k, v] of Object.entries(props))
    if (v !== undefined && v !== null && v !== "") attrs[`data-track-${k}`] = String(v);
  return attrs;
}

/** Reads an element's `dataset` back into the event and its properties (dataset turns
 * data-track-show into "trackShow"). */
export function fromDataset(
  dataset: Record<string, string | undefined>,
): { event: AnalyticsEvent; props: Record<string, string> } | null {
  if (!dataset.track) return null;
  const props: Record<string, string> = {};
  for (const [k, v] of Object.entries(dataset))
    if (k.startsWith("track") && k !== "track" && v !== undefined)
      props[k.charAt(5).toLowerCase() + k.slice(6)] = v;
  return { event: dataset.track as AnalyticsEvent, props };
}

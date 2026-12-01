/** The show-card color experiment (decision 55): one sticky-note yellow (control) against three
 * colors that rotate card by card ("rotating"). PostHog's flag `show-card-colors` picks the variant. */
export const CARD_COLORS_FLAG = "show-card-colors";
/** localStorage key: the last variant, applied before first paint by the theme script. */
export const CARD_COLORS_STORAGE = "cards";

export type CardVariant = "rotating" | null;

/** Only visitors who accepted the analytics cookie take part: without it there's no stable id to
 * keep them in one variant, and nothing may be stored. Everyone else sees the control. */
export function cardVariant(
  consent: "granted" | "denied" | "pending",
  flag: string | boolean | undefined,
): CardVariant {
  return consent === "granted" && flag === "rotating" ? "rotating" : null;
}

import { describe, expect, it } from "vitest";
import { fromDataset, trackAttrs } from "@/lib/track";

/** What the browser's `dataset` holds for these attributes (data-track-show-id → trackShowId). */
function dataset(attrs: Record<string, string>) {
  return Object.fromEntries(
    Object.entries(attrs).map(([k, v]) => [
      k.slice(5).replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()),
      v,
    ]),
  );
}

describe("trackAttrs / fromDataset", () => {
  it("marks an element with the event and its properties", () => {
    expect(trackAttrs("ticket_clicked", { show: "abc", free: false })).toEqual({
      "data-track": "ticket_clicked",
      "data-track-show": "abc",
      "data-track-free": "false",
    });
  });

  it("leaves out empty properties", () => {
    expect(
      trackAttrs("show_opened", { show: "abc", venue: undefined, band: null, uf: "" }),
    ).toEqual({ "data-track": "show_opened", "data-track-show": "abc" });
  });

  it("reads the event back from the dataset", () => {
    const attrs = trackAttrs("directions_opened", { venue: "a-porta", showId: "x1" });
    expect(fromDataset(dataset(attrs))).toEqual({
      event: "directions_opened",
      props: { venue: "a-porta", showId: "x1" },
    });
  });

  it("ignores elements without an event and unrelated data attributes", () => {
    expect(fromDataset({ show: "" })).toBeNull();
    expect(fromDataset({ track: "link_copied", pin: "x" })).toEqual({
      event: "link_copied",
      props: {},
    });
  });
});

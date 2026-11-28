import { describe, expect, it } from "vitest";
import { clampZoom, zoomScroll } from "@/components/map/zoom";

describe("clampZoom", () => {
  it("keeps the zoom between the limits", () => {
    expect(clampZoom(10, 0.12, 4)).toBe(4);
    expect(clampZoom(0.01, 0.12, 4)).toBe(0.12);
    expect(clampZoom(1.5, 0.12, 4)).toBe(1.5);
  });
});

describe("zoomScroll", () => {
  it("keeps the map point under the anchor in place (buttons, trackpad)", () => {
    // Point at map x = 1000 + 100 = 1100 px; doubled it's at 2200, still shown at x = 100.
    expect(zoomScroll({ left: 1000, top: 500 }, { x: 100, y: 50 }, { x: 100, y: 50 }, 2)).toEqual({
      left: 2100,
      top: 1050,
    });
  });

  it("moves that point to where the fingers ended (pinch while dragging)", () => {
    // Same point, but the fingers moved 30 px right and 20 px up: it ends under (130, 30).
    expect(zoomScroll({ left: 1000, top: 500 }, { x: 100, y: 50 }, { x: 130, y: 30 }, 2)).toEqual({
      left: 2070,
      top: 1070,
    });
  });

  it("leaves the space around the map unscaled (pan room)", () => {
    // Map starts 500 px into the scroll area. Screen point (100, 50) is map px 1100 - 500 = 600;
    // doubled it's 1200, so map + room puts it at 1700, still shown at x = 100.
    expect(
      zoomScroll({ left: 1000, top: 500 }, { x: 100, y: 50 }, { x: 100, y: 50 }, 2, {
        x: 500,
        y: 300,
      }),
    ).toEqual({ left: 1600, top: 750 });
  });
});

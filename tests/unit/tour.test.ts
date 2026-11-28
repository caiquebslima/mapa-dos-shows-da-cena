import { describe, expect, it } from "vitest";
import { proximityTour, stepTour } from "@/components/map/tour";

const p = (id: string, x: number, y: number) => ({ id, x, y });

describe("proximityTour", () => {
  it("starts at the westmost point and always goes to the nearest one not yet visited", () => {
    // a(0) ... b(10) c(11) ... d(30); e is close to a but above it.
    const order = proximityTour([
      p("d", 30, 0),
      p("c", 11, 0),
      p("a", 0, 0),
      p("e", 1, 3),
      p("b", 10, 0),
    ]);
    expect(order).toEqual(["a", "e", "b", "c", "d"]);
  });

  it("is the same whatever order the points come in", () => {
    const pts = [p("a", 0, 0), p("b", 5, 5), p("c", 9, 1)];
    expect(proximityTour([...pts].reverse())).toEqual(proximityTour(pts));
  });

  it("steps forward and back, wrapping at the ends", () => {
    const tour = ["a", "b", "c"];
    expect(stepTour(tour, "b", 1)).toBe("c");
    expect(stepTour(tour, "c", 1)).toBe("a");
    expect(stepTour(tour, "a", -1)).toBe("c");
    expect(stepTour(["a"], "a", 1)).toBeNull();
    expect(stepTour(tour, "zz", 1)).toBeNull();
  });
});

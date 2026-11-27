import { describe, expect, it } from "vitest";
import { wobblyPath } from "@/components/map/wobble";

const square: [number, number][] = [
  [10, 10],
  [110, 10],
  [110, 110],
  [10, 110],
];
const numbers = (d: string) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

describe("wobblyPath", () => {
  it("is deterministic for a seed", () => {
    expect(wobblyPath(square, 1)).toBe(wobblyPath(square, 1));
  });

  it("differs between seeds", () => {
    expect(wobblyPath(square, 1)).not.toBe(wobblyPath(square, 2));
  });

  it("is a closed path", () => {
    const d = wobblyPath(square, 3);
    expect(d.startsWith("M")).toBe(true);
    expect(d.trim().endsWith("Z")).toBe(true);
  });

  it("stays close to the source shape", () => {
    const amp = 2.5;
    for (const v of numbers(wobblyPath(square, 4, amp))) {
      // control points may bulge past the corners a little; never far
      expect(v).toBeGreaterThanOrEqual(10 - amp * 2 - 20);
      expect(v).toBeLessThanOrEqual(110 + amp * 2 + 20);
    }
    const start = numbers(wobblyPath(square, 4, amp)).slice(0, 2);
    expect(Math.abs(start[0] - 10)).toBeLessThanOrEqual(amp);
    expect(Math.abs(start[1] - 10)).toBeLessThanOrEqual(amp);
  });
});

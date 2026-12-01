import { describe, expect, it } from "vitest";
import { cardVariant } from "@/lib/experiments";

describe("cardVariant", () => {
  it("rotates colors only for visitors who accepted and drew the rotating variant", () => {
    expect(cardVariant("granted", "rotating")).toBe("rotating");
  });

  it("shows the control otherwise", () => {
    expect(cardVariant("granted", "control")).toBeNull();
    expect(cardVariant("granted", undefined)).toBeNull();
    expect(cardVariant("pending", "rotating")).toBeNull();
    expect(cardVariant("denied", "rotating")).toBeNull();
  });
});

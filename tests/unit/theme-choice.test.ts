import { describe, expect, it } from "vitest";
import { themeAfterToggle } from "@/components/theme/theme-choice";

describe("themeAfterToggle", () => {
  it("flips what's on screen; matching the system means following it again (nothing saved)", () => {
    // Phone in light mode, site light (following it): tap → dark is pinned.
    expect(themeAfterToggle("light", "light")).toBe("dark");
    // Tap again → light, which is the phone's own: forget the choice, follow the phone.
    expect(themeAfterToggle("dark", "light")).toBeNull();
    // Phone in dark mode, site dark (following it): tap → light is pinned.
    expect(themeAfterToggle("dark", "dark")).toBe("light");
    expect(themeAfterToggle("light", "dark")).toBeNull();
  });
});

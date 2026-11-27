import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/auth/safe-next";

describe("safeNext", () => {
  it("keeps same-site paths", () => {
    expect(safeNext("/admin/eventos/1")).toBe("/admin/eventos/1");
  });
  it("rejects other origins and protocol-relative URLs", () => {
    expect(safeNext("https://evil.example")).toBe("/admin");
    expect(safeNext("//evil.example")).toBe("/admin");
    expect(safeNext("/\\evil.example")).toBe("/admin");
    expect(safeNext(null)).toBe("/admin");
    expect(safeNext("/\t/evil.example")).toBe("/admin");
    expect(safeNext("/\n/evil.example")).toBe("/admin");
    expect(safeNext(decodeURIComponent("/%09/evil.example"))).toBe("/admin");
  });
});

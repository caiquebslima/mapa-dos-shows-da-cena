import { describe, expect, it } from "vitest";
import { eventRow } from "@/lib/submissions/submit";
import { submissionSchema } from "@/lib/submissions/schema";

const parsed = submissionSchema.parse({
  venue: { kind: "existing", id: "7b0d3f0e-6a52-4a8a-9d3a-1f1f3c2b1a00" },
  date: "2026-12-05",
  time: "21:00",
  bands: [{ kind: "new", name: "Banda Nova" }],
  ticket_url: "https://example.com/ingressos",
  price_min: 20,
  price_max: 40,
  is_free: false,
  turnstileToken: "secret-token",
});

describe("eventRow", () => {
  it("leaves price out of public submissions", () => {
    const row = eventRow(parsed, "venue-id", false);
    expect([row.price_min, row.price_max, row.is_free]).toEqual([null, null, false]);
    expect(row.review_status).toBe("pending");
  });

  it("keeps price for admins", () => {
    const row = eventRow(parsed, "venue-id", true);
    expect([row.price_min, row.price_max]).toEqual([20, 40]);
    expect(row.review_status).toBe("approved");
  });

  it("stores the validated submission as raw, never the captcha token or extra fields", () => {
    const withExtra = { ...parsed, injected: "x".repeat(10) } as typeof parsed;
    const raw = eventRow(withExtra, "venue-id", false).raw as Record<string, unknown>;
    expect(raw).not.toHaveProperty("turnstileToken");
    expect(raw).not.toHaveProperty("injected");
    expect(raw.ticket_url).toBe("https://example.com/ingressos");
  });
});

import { describe, expect, it } from "vitest";
import { dayKey, dayLabel, eventStatus, formatShowDateTime, typedTime } from "@/lib/dates";

const d = (iso: string) => new Date(iso);

describe("dayKey", () => {
  it("uses the São Paulo calendar day", () => {
    expect(dayKey(d("2026-11-29T00:30:00-03:00"))).toBe("2026-11-29");
    expect(dayKey(d("2026-11-28T23:59:00-03:00"))).toBe("2026-11-28");
    // 02:30 UTC is still the previous evening in São Paulo
    expect(dayKey(d("2026-11-29T02:30:00Z"))).toBe("2026-11-28");
  });
});

describe("dayLabel", () => {
  const now = d("2026-11-28T23:00:00-03:00");
  it("says Hoje for the same São Paulo day", () => {
    expect(dayLabel(d("2026-11-28T21:00:00-03:00"), now)).toBe("Hoje");
  });
  it("says Amanhã for a show at 00:30 the next day", () => {
    expect(dayLabel(d("2026-11-29T00:30:00-03:00"), now)).toBe("Amanhã");
  });
  it("spells out other days without -feira", () => {
    expect(dayLabel(d("2026-12-03T20:00:00-03:00"), now)).toBe("quinta, 3 de dezembro");
    expect(dayLabel(d("2026-12-05T20:00:00-03:00"), now)).toBe("sábado, 5 de dezembro");
  });
});

describe("formatShowDateTime", () => {
  it("formats full hours as 21h", () => {
    expect(formatShowDateTime(d("2026-11-28T21:00:00-03:00"))).toBe("sábado, 28 de novembro, 21h");
  });
  it("keeps minutes when not zero", () => {
    expect(formatShowDateTime(d("2026-11-27T21:30:00-03:00"))).toBe("sexta, 27 de novembro, 21h30");
  });
  it("formats midnight as 0h", () => {
    expect(formatShowDateTime(d("2026-11-29T00:30:00-03:00"))).toBe(
      "domingo, 29 de novembro, 0h30",
    );
  });
});

describe("eventStatus", () => {
  const now = d("2026-11-28T23:00:00-03:00");
  it("canceled wins over dates", () => {
    expect(
      eventStatus(
        { starts_at: "2026-11-01T21:00:00-03:00", canceled_at: "2026-10-30T10:00:00-03:00" },
        now,
      ),
    ).toBe("canceled");
  });
  it("past when start is before now", () => {
    expect(eventStatus({ starts_at: "2026-11-01T21:00:00-03:00", canceled_at: null }, now)).toBe(
      "past",
    );
  });
  it("upcoming when start is now or later", () => {
    expect(eventStatus({ starts_at: "2026-12-01T21:00:00-03:00", canceled_at: null }, now)).toBe(
      "upcoming",
    );
  });
});

describe("formatShowTime", () => {
  it("formats time only", async () => {
    const { formatShowTime } = await import("@/lib/dates");
    expect(formatShowTime(new Date("2026-11-29T00:30:00-03:00"))).toBe("0h30");
    expect(formatShowTime(new Date("2026-11-29T21:00:00-03:00"))).toBe("21h");
  });
});

describe("typedTime", () => {
  it("reads an hour alone as o'clock", () => {
    expect(typedTime("19")).toBe("19:00");
    expect(typedTime("9")).toBe("09:00");
    expect(typedTime("19h")).toBe("19:00");
  });
  it("reads hours and minutes with or without a separator", () => {
    expect(typedTime("1930")).toBe("19:30");
    expect(typedTime("930")).toBe("09:30");
    expect(typedTime("19:30")).toBe("19:30");
    expect(typedTime("9:05")).toBe("09:05");
    expect(typedTime("19h30")).toBe("19:30");
    expect(typedTime(" 19.30 ")).toBe("19:30");
  });
  it("gives up on what isn't a time", () => {
    for (const bad of ["", "24", "19:60", "19:3", "abc", "12345"])
      expect(typedTime(bad)).toBeNull();
  });
});

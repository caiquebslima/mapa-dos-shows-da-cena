import { beforeEach, describe, expect, it, vi } from "vitest";

const revalidateTag = vi.fn();
const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidateTag, revalidatePath }));

const { GET: cron } = await import("@/app/api/cron/daily/route");
const { POST: revalidate } = await import("@/app/api/revalidate/route");

beforeEach(() => {
  revalidateTag.mockClear();
  revalidatePath.mockClear();
  process.env.CRON_SECRET = "cron-secret";
  process.env.REVALIDATE_SECRET = "reval-secret";
});

describe("GET /api/cron/daily", () => {
  it("rejects a missing or wrong bearer token", async () => {
    expect((await cron(new Request("http://x/api/cron/daily"))).status).toBe(401);
    expect(
      (
        await cron(
          new Request("http://x/api/cron/daily", { headers: { authorization: "Bearer nope" } }),
        )
      ).status,
    ).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });
  it("revalidates everything with the right token", async () => {
    const res = await cron(
      new Request("http://x/api/cron/daily", { headers: { authorization: "Bearer cron-secret" } }),
    );
    expect(res.status).toBe(200);
    expect(revalidateTag).toHaveBeenCalledTimes(1);
    expect(revalidateTag).toHaveBeenCalledWith("content", { expire: 0 });
    expect(revalidatePath).toHaveBeenCalledWith("/sitemap.xml");
  });
  it("refuses when the secret isn't configured", async () => {
    delete process.env.CRON_SECRET;
    expect(
      (
        await cron(
          new Request("http://x/api/cron/daily", {
            headers: { authorization: "Bearer undefined" },
          }),
        )
      ).status,
    ).toBe(401);
  });
});

describe("POST /api/revalidate", () => {
  it("rejects a wrong secret", async () => {
    const res = await revalidate(
      new Request("http://x/api/revalidate", {
        method: "POST",
        headers: { "x-revalidate-secret": "no" },
      }),
    );
    expect(res.status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });
  it("revalidates with the right secret", async () => {
    const res = await revalidate(
      new Request("http://x/api/revalidate", {
        method: "POST",
        headers: { "x-revalidate-secret": "reval-secret" },
      }),
    );
    expect(res.status).toBe(200);
    expect(revalidateTag).toHaveBeenCalledTimes(1);
  });
});

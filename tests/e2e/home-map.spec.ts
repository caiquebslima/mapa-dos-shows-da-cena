import { test, expect, type Page } from "@playwright/test";
import { expectNoA11yViolations } from "./axe";

const pin = (page: Page, name: RegExp | string) => page.getByRole("button", { name });
const panel = (page: Page) => page.locator("[data-venue-panel]");

test.describe("pins", () => {
  test("venues without a position are not pins; labels say how many shows", async ({ page }) => {
    await page.goto("/");
    await expect(pin(page, "Casa Rockambole, 2 shows")).toBeVisible();
    await expect(pin(page, "Picles, 1 show")).toBeVisible();
    await expect(pin(page, /^Sem Posição/)).toHaveCount(0);
    const empty = pin(page, "Bolor, nenhum show");
    await expect(empty).toHaveAttribute("data-empty", "");
    // Greyed out: no upcoming show.
    const dot = empty.locator("[data-dot]");
    expect(Number(await dot.evaluate((el) => getComputedStyle(el).opacity))).toBeLessThan(1);
  });

  test("crowded pins: a slightly off-center tap still opens the nearest venue", async ({
    page,
  }) => {
    await page.goto("/");
    const a = page.getByRole("button", { name: /^Densa 3,/ });
    const b = page.getByRole("button", { name: /^Densa 4,/ });
    await expect(a).toBeVisible();
    // The whole state's map opens zoomed in: zoom out until the two dots are really crowded.
    const gap = async () => {
      const [ra, rb] = [(await a.boundingBox())!, (await b.boundingBox())!];
      return Math.abs(rb.x - ra.x);
    };
    for (let i = 0; i < 15 && (await gap()) >= 40; i++)
      await page.getByRole("button", { name: "Afastar mapa" }).click();
    expect(await gap()).toBeLessThan(40);
    // In the middle of the screen, clear of the fixed header (the map has room to pan around it).
    await a.evaluate((el) => el.scrollIntoView({ block: "center", inline: "center" }));
    const [ba, bb] = [(await a.boundingBox())!, (await b.boundingBox())!];
    const [ax, ay, bx] = [ba.x + ba.width / 2, ba.y + ba.height / 2, bb.x + bb.width / 2];
    // 40% of the way toward the neighbor: closer to Densa 3, so Densa 3 must win.
    await page.mouse.click(ax + (bx - ax) * 0.4, ay);
    await expect(
      page.locator("[data-venue-panel]").getByRole("heading", { name: "Densa 3" }),
    ).toBeVisible();
  });

  test("pins are at least 24px apart and their tap areas at least 24px", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-pin]").first()).toBeVisible(); // pins render after hydration
    const boxes = await page.locator("[data-pin]").evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2, h: r.height, w: r.width };
      }),
    );
    expect(boxes.length).toBeGreaterThan(2);
    for (const a of boxes) {
      expect(a.h).toBeGreaterThanOrEqual(24);
      expect(a.w).toBeGreaterThanOrEqual(24);
      for (const b of boxes)
        if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(24);
    }
  });
});

test.describe("venue panel", () => {
  test("opening a pin selects it, updates the URL and focuses the panel heading", async ({
    page,
  }) => {
    await page.goto("/");
    const p = pin(page, "Casa Rockambole, 2 shows");
    await p.click();
    await expect(page).toHaveURL(/\?venue=casa-rockambole/);
    await expect(p).toHaveAttribute("data-active", "");
    await expect(panel(page).getByRole("heading", { name: "Casa Rockambole" })).toBeFocused();
    const dotColor = await p
      .locator("[data-dot]")
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    const selected = await page.evaluate(() => {
      const probe = document.createElement("div");
      probe.style.color = "var(--selected)";
      document.body.append(probe);
      const c = getComputedStyle(probe).color;
      probe.remove();
      return c;
    });
    expect(dotColor).toBe(selected);
  });

  test("loading ?venue= opens that panel directly", async ({ page }) => {
    await page.goto("/?venue=picles");
    await expect(panel(page).getByRole("heading", { name: "Picles" })).toBeVisible();
  });

  test("Esc and the close button close it and return focus to the pin", async ({ page }) => {
    await page.goto("/");
    const p = pin(page, "Picles, 1 show");
    await p.click();
    await expect(panel(page).getByRole("heading", { name: "Picles" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(panel(page)).toHaveCount(0);
    await expect(page).not.toHaveURL(/venue=/);
    await expect(p).toBeFocused();

    await p.click();
    await expect(panel(page).getByRole("heading", { name: "Picles" })).toBeFocused();
    await panel(page).getByRole("button", { name: "Fechar" }).click();
    await expect(panel(page)).toHaveCount(0);
    await expect(p).toBeFocused();
  });

  test("shows the full list with links, prices and a canceled show", async ({ page }, info) => {
    await page.goto("/?venue=casa-rockambole");
    if (info.project.name === "mobile")
      await panel(page).getByRole("button", { name: "Ver mais" }).click();
    const list = panel(page);
    await expect(list.getByRole("link", { name: "Gürgel", exact: true })).toHaveAttribute(
      "href",
      "/bandas/gurgel",
    );
    await expect(
      list.getByRole("link", { name: "Ingressos para Gürgel + Schlop" }),
    ).toHaveAttribute("href", "https://example.com/ingresso-1");
    await expect(list.getByText("R$ 20–40")).toBeVisible();
    await expect(list.getByText("Grátis")).toBeVisible();
    await expect(list.getByText("cancelado")).toBeVisible();
    await expect(list.getByRole("link", { name: /Google Maps/ })).toHaveAttribute(
      "href",
      "https://www.google.com/maps/search/?api=1&query=Casa%20Rockambole%2C%20S%C3%A3o%20Paulo%2C%20SP",
    );
  });

  test("Google Maps link searches the venue's name and city when it has no address", async ({
    page,
  }) => {
    await page.goto("/?venue=picles");
    await expect(panel(page).getByRole("heading", { name: "Picles" })).toBeVisible();
    if ((await panel(page).getByRole("button", { name: "Ver mais" }).count()) > 0)
      await panel(page).getByRole("button", { name: "Ver mais" }).click();
    await expect(panel(page).getByRole("link", { name: /Google Maps/ })).toHaveAttribute(
      "href",
      "https://www.google.com/maps/search/?api=1&query=Picles%2C%20S%C3%A3o%20Paulo%2C%20SP",
    );
  });

  test("axe passes with the panel open in both color schemes", async ({ page }) => {
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await page.goto("/?venue=casa-rockambole");
      await expect(panel(page)).toBeVisible();
      await expectNoA11yViolations(page);
    }
  });
});

test.describe("mobile sheet", () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) >= 1024, "mobile only");

  test("opens at peek with the next show only, then expands", async ({ page }) => {
    await page.goto("/");
    await pin(page, "Casa Rockambole, 2 shows").click();
    await expect(panel(page)).toHaveAttribute("data-snap", "peek");
    await expect(panel(page).locator("[data-show]")).toHaveCount(1);
    await panel(page).getByRole("button", { name: "Ver mais" }).click();
    await expect(panel(page)).toHaveAttribute("data-snap", "expanded");
    await expect(panel(page).locator("[data-show]")).toHaveCount(3);
  });

  test("tapping another pin swaps the venue without closing, and keeps the pin above the sheet", async ({
    page,
  }) => {
    await page.goto("/");
    await pin(page, "Casa Rockambole, 2 shows").click();
    const far = pin(page, "Fim do Mapa, 1 show");
    await far.scrollIntoViewIfNeeded();
    await far.click();
    await expect(panel(page).getByRole("heading", { name: "Fim do Mapa" })).toBeVisible();
    await expect(page).toHaveURL(/\?venue=fim-do-mapa/);
    await page.waitForTimeout(400);
    const pinBox = (await far.boundingBox())!;
    const sheetBox = (await panel(page).boundingBox())!;
    expect(pinBox.y + pinBox.height).toBeLessThanOrEqual(sheetBox.y);
  });
});

test.describe("desktop panel", () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) < 1024, "desktop only");

  test("opens in the side drawer next to the map", async ({ page }) => {
    await page.goto("/?venue=casa-rockambole");
    await expect(page.locator("#venue-slot [data-venue-panel]")).toBeVisible();
    await expect(page.locator("[data-venue-panel] [data-show]")).toHaveCount(3);
  });
});

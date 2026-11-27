import { test, expect } from "@playwright/test";
import { expectNoA11yViolations } from "./axe";

test.describe("band search", () => {
  test("finds bands ignoring accents and case", async ({ page }) => {
    await page.goto("/bandas");
    const search = page.getByRole("searchbox", { name: "Buscar banda" });
    await search.fill("gurgel");
    await expect(page.getByRole("link", { name: "Gürgel", exact: true })).toHaveAttribute(
      "href",
      "/bandas/gurgel",
    );
    await search.fill("agua");
    await expect(page.getByRole("link", { name: "Bar & Lanches d'Água" })).toHaveAttribute(
      "href",
      "/bandas/bar-lanches-d-agua",
    );
    await search.fill("BANDA");
    await expect(page.getByRole("link", { name: "Banda 🎸" })).toHaveAttribute(
      "href",
      "/bandas/banda",
    );
    await expect(page.getByRole("link", { name: "Banda Pendente" })).toHaveCount(0);
    await search.fill("zzz nada");
    await expect(page.getByText("Nenhuma banda encontrada")).toBeVisible();
  });
});

test.describe("band page", () => {
  test("lists upcoming then past shows and lights up the band's venues", async ({ page }) => {
    await page.goto("/bandas/gurgel");
    await expect(page.getByRole("heading", { level: 1, name: "Gürgel" })).toBeVisible();
    const upcoming = page.locator("[data-upcoming] [data-show]");
    const past = page.locator("[data-past] [data-show]");
    await expect(upcoming).toHaveCount(2);
    await expect(past).toHaveCount(1);
    await expect(page.getByRole("link", { name: "Last.fm" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Casa Rockambole/ })).toHaveAttribute(
      "data-active",
      "",
    );
    await expect(page.getByRole("button", { name: /^Agenda Bar/ })).toHaveAttribute(
      "data-active",
      "",
    );
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);
  });

  test("shows the Last.fm link only when set", async ({ page }) => {
    await page.goto("/bandas/schlop");
    await expect(page.getByRole("link", { name: "Last.fm" })).toHaveAttribute(
      "href",
      "https://www.last.fm/music/Schlop",
    );
  });

  test("keeps tricky names exactly as stored", async ({ page }) => {
    await page.goto("/bandas/bar-lanches-d-agua");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bar & Lanches d'Água");
    await page.goto("/bandas/banda");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Banda 🎸");
  });

  // Streamed pages keep HTTP 200 once streaming starts; Next renders not-found with a noindex tag.
  test("pending and unknown bands show the not-found page, noindex", async ({ page }) => {
    for (const path of ["/bandas/banda-pendente", "/bandas/nao-existe"]) {
      await page.goto(path);
      await expect(
        page.getByRole("heading", { level: 1, name: "Página não encontrada" }),
      ).toBeVisible();
      expect(await page.locator('meta[name="robots"][content*="noindex"]').count()).toBeGreaterThan(
        0,
      );
    }
  });
});

test.describe("venue page", () => {
  test("lists upcoming and past shows and links back to the map", async ({ page }) => {
    await page.goto("/casas/picles");
    await expect(page.getByRole("heading", { level: 1, name: "Picles" })).toBeVisible();
    await expect(page.locator("[data-upcoming] [data-show]")).toHaveCount(1);
    await expect(page.locator("[data-past] [data-show]")).toHaveCount(1);
    await expect(page.getByRole("link", { name: "Ver no mapa" })).toHaveAttribute(
      "href",
      "/?venue=picles",
    );
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);
    await page.goto("/casas/nao-existe");
    await expect(
      page.getByRole("heading", { level: 1, name: "Página não encontrada" }),
    ).toBeVisible();
  });
});

test.describe("seo files", () => {
  test("sitemap lists approved venues and bands only", async ({ request }) => {
    const xml = await (await request.get("/sitemap.xml")).text();
    expect(xml).toContain("/casas/picles");
    expect(xml).toContain("/bandas/gurgel");
    expect(xml).not.toContain("banda-pendente");
  });

  test("robots keeps /admin out", async ({ request }) => {
    const txt = await (await request.get("/robots.txt")).text();
    expect(txt).toMatch(/Disallow: \/admin/);
    expect(txt).toContain("sitemap.xml");
  });
});

test("pages pass axe in both color schemes", async ({ page }) => {
  for (const path of ["/bandas", "/bandas/gurgel", "/casas/casa-rockambole"]) {
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await page.goto(path);
      await expectNoA11yViolations(page);
    }
  }
});

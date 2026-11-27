import { test, expect } from "@playwright/test";

const REGION_IDS = [
  "centro",
  "zona-oeste",
  "zona-norte",
  "zona-sul",
  "zona-leste",
  "osasco",
  "taboao-da-serra",
  "embu-das-artes",
  "santo-andre",
  "sao-bernardo-do-campo",
  "sao-caetano-do-sul",
  "diadema",
  "maua",
  "guarulhos",
  "ferraz-de-vasconcelos",
  "poa",
  "suzano",
  "mogi-das-cruzes",
];

test("map art has every region and stays under 30 KB", async ({ page }) => {
  await page.goto("/");
  const svg = page.locator('svg[aria-label="Mapa ilustrado da Grande São Paulo"]');
  await expect(svg).toBeVisible();
  for (const id of REGION_IDS) await expect(page.locator(`#region-${id}`)).toHaveCount(1);
  const size = await svg.evaluate((el) => el.outerHTML.length);
  expect(size).toBeLessThan(30_000);
});

test("outlines wobble", async ({ page }) => {
  await page.goto("/");
  const anim = await page
    .locator(".wobble-1")
    .first()
    .evaluate((el) => getComputedStyle(el).animationName);
  expect(anim).not.toBe("none");
});

test("reduced motion stops the wobble and shows one outline", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const path = page.locator(".wobble-0").first();
  expect(await path.evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
  expect(await path.evaluate((el) => getComputedStyle(el).visibility)).toBe("visible");
  expect(
    await page
      .locator(".wobble-1")
      .first()
      .evaluate((el) => getComputedStyle(el).display),
  ).toBe("none");
});

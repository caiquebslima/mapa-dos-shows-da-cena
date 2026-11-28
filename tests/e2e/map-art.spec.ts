import { test, expect } from "@playwright/test";

const svg = 'svg[aria-label="Mapa ilustrado do estado de São Paulo"]';

test("Greater SP is in the page; the rest of the state loads in tiles", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(svg).first()).toBeVisible();
  const inline = page.locator(`.map-viewport ${svg} > .borders [data-border]`);
  expect(await inline.count()).toBeGreaterThan(100);
  // Budget: the inline SVG gzipped (it travels twice: HTML and React payload) under 25 KB.
  const gzipped = await page
    .locator(svg)
    .first()
    .evaluate(async (el) => {
      const stream = new Blob([el.outerHTML]).stream().pipeThrough(new CompressionStream("gzip"));
      return (await new Response(stream).arrayBuffer()).byteLength;
    });
  expect(gzipped).toBeLessThan(25_000);
  // Zooming far out brings every tile in: about 2000 borders in all.
  for (let i = 0; i < 12; i++) await page.getByRole("button", { name: "Afastar mapa" }).click();
  await expect
    .poll(() => page.locator(`.map-viewport ${svg} [data-border]`).count())
    .toBeGreaterThan(2000);
});

test("borders of cities with shows boil; the rest stay still", async ({ page }) => {
  await page.goto("/");
  const boiling = page.locator(`${svg} .boil`);
  expect(await boiling.count()).toBeGreaterThan(0);
  const names = await boiling
    .first()
    .locator("path")
    .evaluateAll((els) => els.map((e) => getComputedStyle(e).animationName));
  expect(names).toEqual(["boil", "boil", "boil"]);
  // Still borders outnumber boiling ones by far (most cities have no shows).
  expect(await page.locator(`${svg} path[data-border]`).count()).toBeGreaterThan(1500);
});

test("reduced motion stops the boiling", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  expect(
    await page
      .locator(`${svg} .boil path`)
      .first()
      .evaluate((el) => getComputedStyle(el).animationName),
  ).toBe("none");
});

test("the map opens centered on the capital", async ({ page }) => {
  await page.goto("/");
  const viewport = page.locator(".map-viewport").first();
  await expect(viewport).toBeVisible();
  const centro = page.locator(`${svg} .zone-labels text`, { hasText: "Centro" }).first();
  await expect
    .poll(async () => {
      const [v, c] = [(await viewport.boundingBox())!, (await centro.boundingBox())!];
      const [cx, cy] = [c.x + c.width / 2, c.y + c.height / 2];
      return cx > v.x && cx < v.x + v.width && cy > v.y && cy < v.y + v.height;
    })
    .toBe(true);
  expect(await viewport.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
});

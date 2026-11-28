import { test, expect } from "@playwright/test";

const svg = 'svg[aria-label="Mapa ilustrado do estado de São Paulo"]';

test("Greater SP is in the page; the rest of the state loads in tiles", async ({ page }) => {
  await page.goto("/");
  // The interactive map (not the loading placeholder) has rendered.
  await expect(page.locator(`.map-viewport ${svg}`)).toBeVisible();
  const inline = page.locator(`.map-viewport ${svg} > .borders [data-border]`);
  expect(await inline.count()).toBeGreaterThan(100);
  // Budget: the inline SVG gzipped (it travels twice: HTML and React payload) under 25 KB.
  const gzipped = await page.locator(`.map-viewport ${svg}`).evaluate(async (el) => {
    // What the page carries: tiles fetched afterwards (as the map comes near them) don't count.
    const inlineOnly = el.cloneNode(true) as Element;
    for (const t of inlineOnly.querySelectorAll(".lazy-tiles > g")) t.replaceChildren();
    const html = inlineOnly.outerHTML;
    const stream = new Blob([html]).stream().pipeThrough(new CompressionStream("gzip"));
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
  await expect(page.locator(`.map-viewport ${svg}`)).toBeVisible();
  const boiling = page.locator(`.map-viewport ${svg} .boil`);
  expect(await boiling.count()).toBeGreaterThan(0);
  const names = await boiling
    .first()
    .locator("path")
    .evaluateAll((els) => els.map((e) => getComputedStyle(e).animationName));
  expect(names).toEqual(["boil", "boil", "boil"]);
  // Still borders outnumber boiling ones by far (most cities have no shows; far ones come in tiles).
  const still = await page.locator(`.map-viewport ${svg} path[data-border]`).count();
  expect(still).toBeGreaterThan(5 * (await boiling.count()));
});

test("reduced motion stops the boiling", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(`.map-viewport ${svg}`)).toBeVisible();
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

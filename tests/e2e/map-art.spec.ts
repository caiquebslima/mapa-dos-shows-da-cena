import { test, expect } from "@playwright/test";

const svg = 'svg[aria-label="Mapa ilustrado da Grande São Paulo"]';

test("the drawing has one path per city and stays small once compressed", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(svg).first()).toBeVisible();
  await expect(page.locator(`${svg} path.city`)).toHaveCount(39);
  await expect(page.locator(`${svg} path[data-city="27"] title`)).toHaveText("São Paulo");
  // Budget: the inline SVG gzipped (what actually travels) under 15 KB.
  const gzipped = await page
    .locator(svg)
    .first()
    .evaluate(async (el) => {
      const stream = new Blob([el.outerHTML]).stream().pipeThrough(new CompressionStream("gzip"));
      return (await new Response(stream).arrayBuffer()).byteLength;
    });
  expect(gzipped).toBeLessThan(15_000);
});

test("each city wobbles on its own", async ({ page }) => {
  await page.goto("/");
  const anim = await page
    .locator(`${svg} path.city`)
    .evaluateAll((els) =>
      els
        .slice(0, 3)
        .map((e) => [getComputedStyle(e).animationName, getComputedStyle(e).animationDelay]),
    );
  expect(anim.every(([name]) => name === "jiggle")).toBe(true);
  expect(new Set(anim.map(([, delay]) => delay)).size).toBe(3);
});

test("reduced motion stops the wobble", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  expect(
    await page
      .locator(`${svg} path.city`)
      .first()
      .evaluate((el) => getComputedStyle(el).animationName),
  ).toBe("none");
});

test("the map opens centered on the capital", async ({ page }) => {
  await page.goto("/");
  const viewport = page.locator(".map-viewport").first();
  await expect(viewport).toBeVisible();
  const capital = page.locator(`${svg} path[data-city="27"]`).first();
  await expect
    .poll(async () => {
      const [v, c] = [(await viewport.boundingBox())!, (await capital.boundingBox())!];
      const [cx, cy] = [c.x + c.width / 2, c.y + c.height / 2];
      return cx > v.x && cx < v.x + v.width && cy > v.y && cy < v.y + v.height;
    })
    .toBe(true);
  expect(await viewport.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
});

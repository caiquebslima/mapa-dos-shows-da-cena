import { test, expect } from "@playwright/test";
import { expectNoA11yViolations } from "./axe";

const bg = (page: import("@playwright/test").Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const fg = (page: import("@playwright/test").Page) =>
  page.evaluate(() => getComputedStyle(document.body).color);

/** The switch to theme `to`: in the header on desktop; on phones inside the "Menu" (opened here). */
async function themeButton(page: import("@playwright/test").Page, to: "claro" | "escuro") {
  const menu = page.getByRole("button", { name: "Menu" });
  if (!(await menu.isVisible())) return page.getByRole("button", { name: `Mudar para tema ${to}` });
  const inMenu = page.getByRole("button", { name: `Tema ${to}` });
  if (!(await inMenu.isVisible())) await menu.click();
  return inMenu;
}

test("dark OS preference gives black background and white ink", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  expect(await bg(page)).toBe("rgb(0, 0, 0)");
  expect(await fg(page)).toBe("rgb(255, 255, 255)");
  expect(await page.getAttribute("html", "data-theme")).toBeNull();
  await expect(await themeButton(page, "claro")).toBeVisible();
});

test("light OS preference gives paper background and black ink", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  expect(await bg(page)).not.toBe("rgb(0, 0, 0)");
  expect(await fg(page)).toBe("rgb(0, 0, 0)");
  await expect(await themeButton(page, "escuro")).toBeVisible();
});

test("toggle choice overrides the OS and survives reload without a flash", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.addInitScript(() => {
    const record = () => {
      const w = window as unknown as { __firstTheme?: string | null };
      if (w.__firstTheme === undefined && document.body)
        w.__firstTheme = document.documentElement.getAttribute("data-theme");
    };
    new MutationObserver(record).observe(document, { childList: true, subtree: true });
  });
  await page.goto("/");
  await (await themeButton(page, "claro")).click();
  expect(await page.getAttribute("html", "data-theme")).toBe("light");
  expect(await fg(page)).toBe("rgb(0, 0, 0)");

  await page.reload();
  expect(
    await page.evaluate(() => (window as unknown as { __firstTheme?: string }).__firstTheme),
  ).toBe("light");
  expect(await fg(page)).toBe("rgb(0, 0, 0)");
  await expect(await themeButton(page, "escuro")).toBeVisible();
});

test("toggle works from the keyboard", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const toggle = await themeButton(page, "claro");
  await toggle.focus();
  await page.keyboard.press("Enter");
  expect(await page.getAttribute("html", "data-theme")).toBe("light");
  // Back to the OS's own theme (dark): nothing pinned, the site follows the OS again.
  await page.keyboard.press("Space");
  expect(await page.getAttribute("html", "data-theme")).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem("theme"))).toBeNull();
  expect(await bg(page)).toBe("rgb(0, 0, 0)");
});

test("page is pt-BR and passes axe in both schemes", async ({ page }) => {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await page.goto("/");
    expect(await page.getAttribute("html", "lang")).toBe("pt-BR");
    await expectNoA11yViolations(page);
  }
});

test("visually hidden headings stay hidden but readable by screen readers", async ({ page }) => {
  await page.goto("/");
  const h1 = page.getByRole("heading", { level: 1, name: "Mapa dos Shows da Cena" });
  await expect(h1).toHaveCount(1);
  const box = (await h1.boundingBox())!;
  expect(box.width * box.height).toBeLessThanOrEqual(1);
});

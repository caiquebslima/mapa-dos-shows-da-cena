import { test, expect, type Page } from "@playwright/test";
import { expectNoA11yViolations } from "./axe";
import { spDay } from "./fixtures";

// Client clock pinned to noon today in São Paulo; fixture shows are today 23:59, tomorrow 00:30 and +5 days 20:00.
const pinClock = (page: Page) => page.clock.setFixedTime(new Date(`${spDay(0)}T12:00:00-03:00`));
const longLabel = (days: number) =>
  new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    weekday: "long",
    day: "numeric",
    month: "long",
  })
    .format(new Date(`${spDay(days)}T12:00:00-03:00`))
    .replace("-feira", "");
const agenda = (page: Page) => page.locator("[data-agenda]");

test.describe("mobile tabs", () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) >= 1024, "mobile only");

  test("Mapa and Agenda are full-screen tabs; ?view=agenda opens the agenda", async ({ page }) => {
    await pinClock(page);
    await page.goto("/");
    await expect(page.getByRole("tab", { name: "Mapa" })).toHaveAttribute("aria-selected", "true");
    await expect(agenda(page)).toBeHidden();
    await page.getByRole("tab", { name: "Agenda" }).click();
    await expect(agenda(page)).toBeVisible();
    await expect(page.locator(".map-art").first()).toBeHidden();
    await expect(page).toHaveURL(/view=agenda/);
    await page.goto("/?view=agenda");
    await expect(page.getByRole("tab", { name: "Agenda" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  test("a date never lights up pins on mobile", async ({ page }) => {
    await pinClock(page);
    await page.goto(`/?date=${spDay(5)}`);
    await expect(page.locator("[data-pin][data-active]")).toHaveCount(0);
  });
});

test("groups shows under Hoje, Amanhã and later dates; late-night show counts as Amanhã", async ({
  page,
}) => {
  await pinClock(page);
  await page.goto("/?view=agenda");
  const groups = agenda(page).locator("[data-day]");
  await expect(groups.filter({ has: page.getByRole("heading", { name: "Hoje" }) })).toContainText(
    "Lotico",
  );
  const tomorrow = groups.filter({ has: page.getByRole("heading", { name: "Amanhã" }) });
  await expect(tomorrow).toContainText("0h30");
  await expect(tomorrow).toContainText("Agenda Bar");
  await expect(agenda(page).getByRole("heading", { name: longLabel(5) })).toBeVisible();
});

test("picking a date filters to that day; an empty day says so", async ({ page }) => {
  await pinClock(page);
  await page.goto(`/?view=agenda&date=${spDay(5)}`);
  await expect(agenda(page).locator("[data-day]")).toHaveCount(1);
  await expect(agenda(page).getByRole("heading", { name: longLabel(5) })).toBeVisible();
  await page.goto(`/?view=agenda&date=${spDay(9)}`);
  await expect(agenda(page).getByText("Nenhum show nesse dia")).toBeVisible();
  await agenda(page).getByRole("button", { name: "Ver todas as datas" }).click();
  await expect(page).not.toHaveURL(/date=/);
  await expect(agenda(page).getByRole("heading", { name: "Hoje" })).toBeVisible();
});

test("the date picker sets ?date=", async ({ page }) => {
  await pinClock(page);
  await page.goto("/?view=agenda");
  const input = agenda(page).getByRole("textbox", { name: "Escolher data" });
  await input.fill(spDay(5));
  await input.press("Enter");
  await expect(page).toHaveURL(new RegExp(`date=${spDay(5)}`));
  await expect(agenda(page).locator("[data-day]")).toHaveCount(1);
});

test.describe("desktop", () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) < 1024, "desktop only");

  test("map and agenda side by side; a date lights up that day's venues", async ({ page }) => {
    await pinClock(page);
    await page.goto(`/?date=${spDay(5)}`);
    await expect(agenda(page)).toBeVisible();
    await expect(page.locator(".map-art").first()).toBeVisible();
    await expect(page.getByRole("tab")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Agenda Bar/ })).toHaveAttribute(
      "data-active",
      "",
    );
    await expect(page.getByRole("button", { name: /^Casa Rockambole/ })).not.toHaveAttribute(
      "data-active",
      "",
    );
  });
});

test("axe passes on the agenda in both color schemes", async ({ page }) => {
  await pinClock(page);
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await page.goto("/?view=agenda");
    await expect(agenda(page)).toBeVisible();
    await expectNoA11yViolations(page);
  }
});

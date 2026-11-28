import { test, expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { signInAs } from "./auth";
import { expectNoA11yViolations } from "./axe";

process.loadEnvFile(".env.local");
const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: { persistSession: false },
  },
);

test.describe.configure({ mode: "serial" });
test.skip(({ viewport }) => (viewport?.width ?? 0) < 1024, "admin flows checked on desktop");

test.beforeEach(async ({ context }) => {
  await signInAs(context, "admin-e2e@example.com", { admin: true });
});

async function openVenue(page: Page, name: string) {
  const { data } = await db.from("venues").select("id").eq("name", name).single();
  await page.goto(`/admin/casas/${data!.id}`);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

test("the dashboard lists every queue", async ({ page }) => {
  await page.goto("/admin");
  for (const name of [
    "Shows pendentes",
    "Bandas pendentes",
    "Casas pendentes",
    "Casas sem posição",
    "Nomes não reconhecidos",
  ])
    await expect(page.getByRole("region", { name })).toBeVisible();
  await expect(page.getByRole("region", { name: "Casas sem posição" })).toContainText(
    "Sem Posição",
  );
  await expect(page.getByRole("region", { name: "Bandas pendentes" })).toContainText(
    "Banda Pendente",
  );
  await expectNoA11yViolations(page);
});

test("placing a dot with a click shows the venue on the map", async ({ page }) => {
  await openVenue(page, "Sem Posição");
  const tool = page.getByRole("application", { name: /Posicionar no mapa/ });
  // The map is wider than the screen: click the middle of the visible part of it.
  const view = (await page.locator(".map-viewport").boundingBox())!;
  const box = (await tool.boundingBox())!;
  const [clickX, clickY] = [view.x + view.width / 2, view.y + view.height / 2];
  const expectedLeft = ((clickX - box.x) / box.width) * 100;
  await page.mouse.click(clickX, clickY);
  await expect(tool.locator("[data-preview]")).toBeVisible();
  await page.getByRole("button", { name: "Salvar posição" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Salvo" })).toBeVisible();
  await page.goto("/");
  const pin = page.getByRole("button", { name: /^Sem Posição/ });
  await expect(pin).toBeVisible();
  const left = await pin.evaluate((el) => parseFloat((el as HTMLElement).style.left));
  expect(Math.abs(left - expectedLeft)).toBeLessThan(0.5);
  await expectNoA11yViolations(page);
});

test("the placement tool works from the keyboard and warns when too close to another pin", async ({
  page,
}) => {
  await openVenue(page, "Sem Posição");
  const tool = page.getByRole("application", { name: /Posicionar no mapa/ });
  const previewX = () =>
    tool.locator("[data-preview]").evaluate((el) => parseFloat((el as HTMLElement).style.left));
  await tool.focus();
  await page.keyboard.press("ArrowRight"); // places the preview if there was none (50%), else moves it
  const start = await previewX();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  expect(await previewX()).toBeCloseTo(start + 1, 1);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Salvo" })).toBeVisible();
  // Moving onto Casa Rockambole (30%, 45%) warns; not saved, so other tests keep well-spaced pins.
  await page.locator(".map-viewport").evaluate(
    (vp, [x, y]) => {
      const canvas = vp.firstElementChild as HTMLElement;
      vp.scrollLeft = (x / 100) * canvas.offsetWidth - vp.clientWidth / 2;
      vp.scrollTop = (y / 100) * canvas.offsetHeight - vp.clientHeight / 2;
    },
    [30, 45],
  );
  const box = (await tool.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.45 + 2);
  await expect(page.getByText(/Muito perto de Casa Rockambole/)).toBeVisible();
  await expectNoA11yViolations(page);
});

test("approving a pending show publishes it", async ({ page }) => {
  const { data: venue } = await db.from("venues").select("id").eq("slug", "bolor").single();
  const { data: band } = await db.from("bands").select("id").eq("slug", "lotico").single();
  const starts = new Date(Date.now() + 40 * 3600_000).toISOString();
  const { data: ev } = await db
    .from("events")
    .insert({
      venue_id: venue!.id,
      starts_at: starts,
      source: "submission",
      review_status: "pending",
      is_free: true,
    })
    .select("id")
    .single();
  await db.from("event_bands").insert({ event_id: ev!.id, band_id: band!.id, position: 0 });

  await page.goto("/admin");
  await page
    .getByRole("region", { name: "Shows pendentes" })
    .getByRole("link", { name: /Bolor/ })
    .click();
  await page.getByRole("button", { name: "Aprovar" }).click();
  // A decision goes back to the dashboard, which says what happened.
  await expect(page).toHaveURL(/\/admin\?feito=event-approved/);
  await expect(page.getByRole("status").filter({ hasText: "Show aprovado." })).toBeVisible();
  await page.goto("/casas/bolor");
  await expect(page.locator("[data-upcoming] [data-show]")).toHaveCount(1);
});

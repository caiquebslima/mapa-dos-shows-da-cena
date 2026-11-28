import { test, expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { expectNoA11yViolations } from "./axe";
import { spDay } from "./fixtures";

process.loadEnvFile(".env.local");
const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: { persistSession: false },
  },
);

const bandsInput = (page: Page) => page.getByRole("combobox", { name: "Bandas" });

async function addNewBand(page: Page, name: string) {
  await bandsInput(page).fill(name);
  await page.getByRole("option", { name: `Adicionar "${name}" como banda nova` }).click();
}

/** The time is a 24-hour text field ("2130" becomes 21:30 when the field loses focus). */
async function fillTime(page: Page, hh: string, mm: string) {
  const field = page.getByRole("textbox", { name: /Horário/ });
  await field.fill(hh + mm);
  await field.blur();
  await expect(field).toHaveValue(`${hh}:${mm}`);
}

test("every field has a visible label and the page passes axe", async ({ page }) => {
  await page.goto("/enviar");
  for (const label of ["Casa", "Data", "Horário", "Bandas", "Link dos ingressos"])
    await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
  await expectNoA11yViolations(page);
});

test("unknown band names can be added as new bands", async ({ page }) => {
  await page.goto("/enviar");
  await addNewBand(page, "Banda Que Ninguém Conhece");
  await expect(
    page.getByRole("button", { name: "Remover Banda Que Ninguém Conhece" }),
  ).toBeVisible();
});

test("refuses a 21st band and says why", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/enviar");
  for (let i = 1; i <= 20; i++) await addNewBand(page, `Banda Teste ${i}`);
  await bandsInput(page).fill("Banda Teste 21");
  await page.getByRole("option", { name: /Banda Teste 21/ }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Máximo de 20 bandas por show" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /^Remover Banda Teste/ })).toHaveCount(20);
});

test("a venue not on the list can be suggested, with the typed name filled in", async ({
  page,
}) => {
  await page.goto("/enviar?uf=rj");
  await page.getByRole("combobox", { name: /Casa/ }).click();
  await page.getByPlaceholder("Buscar casa…").fill("Casa Que Não Existe");
  await page
    .getByRole("option", { name: /Adicionar "Casa Que Não Existe" para aprovação/ })
    .click();
  await expect(page.getByLabel(/Nome da casa/)).toHaveValue("Casa Que Não Existe");
  // The map the visitor came from (?uf=rj) preselects the state.
  await expect(page.getByRole("combobox", { name: /Estado/ })).toHaveText(/Rio de Janeiro/);
  await expect(page.getByLabel(/Cidade/)).toBeVisible();
  await expect(page.getByLabel(/Endereço/)).toBeVisible();
  await expect(page.getByLabel("Instagram da casa")).toBeVisible();
});

test("shows field errors from validation", async ({ page }) => {
  await page.goto("/enviar");
  await page.getByRole("button", { name: "Enviar show" }).click();
  await expect(page.getByText("Escolha a casa")).toBeVisible();
  await expect(page.getByText("Escolha pelo menos uma banda")).toBeVisible();
});

test("submits a show for approval", async ({ page }, info) => {
  test.setTimeout(60_000);
  const band = `Banda Envio ${info.project.name}`;
  await page.goto("/enviar");
  await page.getByRole("combobox", { name: "Casa" }).click();
  await page.getByRole("option", { name: "Picles" }).click();
  const date = page.getByRole("textbox", { name: "Data" });
  await date.fill(spDay(3));
  await date.press("Enter");
  await fillTime(page, "21", "30");
  await addNewBand(page, band);
  await page.getByLabel("Link dos ingressos").fill("https://example.com/ingresso?fbclid=x");
  // Turnstile test keys always pass; wait for the widget to hand over its token.
  await expect(page.locator('input[name="cf-turnstile-response"]')).toHaveValue(/.+/, {
    timeout: 20_000,
  });
  await page.getByRole("button", { name: "Enviar show" }).click();
  await expect(page.getByText("Recebido! Vai aparecer depois da aprovação.")).toBeVisible();

  const { data: b } = await db.from("bands").select("id, status").eq("name", band).single();
  expect(b!.status).toBe("pending");
  const { data: link } = await db
    .from("event_bands")
    .select("events(review_status, starts_at, ticket_url)")
    .eq("band_id", b!.id)
    .single();
  const ev = link!.events as unknown as {
    review_status: string;
    starts_at: string;
    ticket_url: string;
  };
  expect(ev.review_status).toBe("pending");
  expect(new Date(ev.starts_at).toISOString()).toBe(
    new Date(`${spDay(3)}T21:30:00-03:00`).toISOString(),
  );
  expect(ev.ticket_url).toBe("https://example.com/ingresso");
});

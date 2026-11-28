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

/** The band picker: a button that opens a search box; picking an option closes it again. */
async function typeBand(page: Page, name: string) {
  const search = page.getByPlaceholder("Nome da banda…");
  // The popup stays open after adding a band; open it only when it's closed.
  if (!(await search.isVisible())) await page.getByRole("combobox", { name: /Bandas/ }).click();
  await search.fill(name);
}

async function addNewBand(page: Page, name: string) {
  await typeBand(page, name);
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
  // Required fields carry a "*" after the label text.
  for (const label of ["Casa", "Data", "Horário", "Bandas", "Link dos ingressos"])
    await expect(
      page.locator("label", { hasText: new RegExp(`^${label}\\*?$`) }).first(),
    ).toBeVisible();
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
  test.setTimeout(90_000);
  await page.goto("/enviar");
  // From the keyboard (type, Enter picks the highlighted "Adicionar … como banda nova"), as when
  // typing a long lineup; tapping 20 times races the popup moving as the chosen bands grow.
  for (let i = 1; i <= 20; i++) {
    await typeBand(page, `Banda Teste ${i}`);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: `Remover Banda Teste ${i}` })).toBeVisible();
  }
  // Full: the picker closes for good and says why.
  await page.keyboard.press("Escape");
  await expect(page.getByRole("combobox", { name: /Bandas/ })).toBeDisabled();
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
  // The form's own "Estado" (the header's select is named "Estado: São Paulo").
  await expect(page.getByRole("combobox", { name: "Estado", exact: true })).toHaveText(
    /Rio de Janeiro/,
  );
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
  // The list shows venues from 3 typed letters.
  await page.getByPlaceholder("Buscar casa…").fill("Pic");
  await page.getByRole("option", { name: "Picles" }).click();
  // A calendar in a popover; its day buttons carry the date as dd/mm/yyyy.
  await page.getByRole("button", { name: /^Data/ }).click();
  const [y, m, d] = spDay(3).split("-");
  await page.locator(`button[data-day="${d}/${m}/${y}"]`).click();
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

test("the pickers list matches only from 3 letters", async ({ page }) => {
  await page.goto("/enviar");
  await page.getByRole("combobox", { name: /Casa/ }).click();
  await expect(page.getByText("Digite pelo menos 3 letras para buscar.")).toBeVisible();
  await expect(page.getByRole("option", { name: "Picles" })).toHaveCount(0);
  await page.getByPlaceholder("Buscar casa…").fill("Pic");
  await expect(page.getByRole("option", { name: "Picles" })).toBeVisible();
});

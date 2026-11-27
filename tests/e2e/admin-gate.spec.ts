import { test, expect } from "@playwright/test";
import { signInAs } from "./auth";
import { expectNoA11yViolations } from "./axe";

test("without a session /admin redirects to the Google login page", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login$/);
  await expect(page.getByRole("button", { name: "Entrar com Google" })).toBeVisible();
  await expectNoA11yViolations(page);
});

test("a signed-in user who is not an admin lands on sem-acesso", async ({ page, context }) => {
  await signInAs(context, `nao-admin-${test.info().project.name}@example.com`);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/sem-acesso$/);
  await expect(page.getByRole("heading", { name: "Sem acesso" })).toBeVisible();
});

test("an admin sees the admin area and can sign out", async ({ page, context }) => {
  const email = `admin-${test.info().project.name}@example.com`;
  await signInAs(context, email, { admin: true });
  await page.goto("/admin");
  await expect(page.getByRole("heading", { level: 1, name: "Painel" })).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login$/);
});

test("admin pages are noindex", async ({ request }) => {
  for (const path of ["/admin", "/admin/login", "/admin/sem-acesso"]) {
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.headers()["x-robots-tag"], path).toContain("noindex");
  }
});

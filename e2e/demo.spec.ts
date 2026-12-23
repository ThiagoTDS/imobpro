// Modo demonstração (docs/demo.md): só roda com DEMO_PASSWORD no .env e a conta demo já restaurada pelo cron.
import { expect, test } from "@playwright/test";

test.skip(!process.env.DEMO_PASSWORD, "modo demonstração desligado (sem DEMO_PASSWORD)");

test("demonstração: entra como corretor e como proprietário sem senha", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Ver como corretor" }).click();
  await expect(page).toHaveURL(/\/painel$/);
  await expect(page.getByText("Ana Corretora (demonstração)").first()).toBeVisible();
  await page.goto("/painel/imoveis");
  await expect(page.getByText("IMV-0001").first()).toBeVisible();

  // O convite por e-mail fica desligado na demonstração.
  await page.goto("/painel/proprietarios");
  await page.locator('main a[href^="/painel/proprietarios/"]:not([href$="/novo"])').first().click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await page.context().clearCookies();
  await page.goto("/entrar");
  await page.getByRole("button", { name: "Ver como proprietário" }).click();
  await expect(page).toHaveURL(/\/portal$/);
  await expect(page.locator('main a[href^="/portal/imoveis/"]')).toHaveCount(2);
});

test("vitrine da demonstração mostra só os imóveis publicados e disponíveis", async ({ page }) => {
  await page.goto("/c/demonstracao");
  await expect(page.getByText("3 imóveis encontrados")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Rua de Demonstração");
});

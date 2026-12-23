// Passada do axe (WCAG 2.1 A/AA) nas telas principais de cada perfil. Reprova com violação séria ou crítica.
import { expect, test } from "@playwright/test";
import { BROKER_SLUG, accounts, axeViolations } from "./helpers";

const publicPages = ["/", "/entrar", "/cadastro", "/recuperar-senha", `/c/${BROKER_SLUG}`];
const brokerPages = [
  "/painel",
  "/painel/imoveis",
  "/painel/imoveis/novo",
  "/painel/proprietarios",
  "/painel/proprietarios/novo",
  "/painel/interessados",
  "/painel/contratos/novo",
  "/painel/relatorios",
  "/painel/notificacoes",
  "/painel/plano",
  "/painel/perfil",
];

async function check(page: import("@playwright/test").Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  await expect(page.locator(".animate-pulse")).toHaveCount(0);
  expect(await axeViolations(page), path).toEqual([]);
}

test.describe("visitante", () => {
  for (const path of publicPages) test(`axe ${path}`, async ({ page }) => check(page, path));

  test("axe detalhe da vitrine", async ({ page }) => {
    await page.goto(`/c/${BROKER_SLUG}`);
    await page.locator(`main a[href^="/c/${BROKER_SLUG}/imoveis/"]`).first().click();
    await check(page, new URL(page.url()).pathname);
  });
});

test.describe("corretor", () => {
  test.use({ storageState: accounts.broker.state });
  for (const path of brokerPages) test(`axe ${path}`, async ({ page }) => check(page, path));

  test("axe detalhes de imóvel, proprietário e interessado", async ({ page }) => {
    for (const list of ["/painel/imoveis", "/painel/proprietarios", "/painel/interessados"]) {
      await page.goto(list);
      await page.locator(`main a[href^="${list}/"]:not([href$="/novo"])`).first().click();
      await check(page, new URL(page.url()).pathname);
    }
  });
});

test.describe("proprietário", () => {
  test.use({ storageState: accounts.owner.state });
  test("axe portal", async ({ page }) => {
    await check(page, "/portal");
    await page.locator('main a[href^="/portal/imoveis/"]').first().click();
    await check(page, new URL(page.url()).pathname);
    await check(page, "/portal/notificacoes");
  });
});

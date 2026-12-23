// Celular (Pixel 7, toque): sem rolagem lateral, menu, galeria e diálogos.
import { expect, test, type Page } from "@playwright/test";
import { BROKER_SLUG, accounts } from "./helpers";

/** Página mais larga que a tela = rolagem lateral (o achado A5/A6 do relatório). */
async function expectNoHorizontalScroll(page: Page) {
  const [scrollWidth, screenWidth] = await page.evaluate(() => [document.documentElement.scrollWidth, screen.width]);
  expect(scrollWidth, page.url()).toBeLessThanOrEqual(screenWidth);
}

test("vitrine no celular: filtros recolhidos, galeria e formulário cabem na tela", async ({ page }) => {
  await page.goto(`/c/${BROKER_SLUG}`);
  await expectNoHorizontalScroll(page);
  await page.locator(`main a[href^="/c/${BROKER_SLUG}/imoveis/"]`).first().click();
  await expect(page.getByRole("button", { name: "Quero ser contatado" })).toBeVisible();
  await expectNoHorizontalScroll(page);
});

test.describe("painel no celular", () => {
  test.use({ storageState: accounts.broker.state });

  test("menu abre, chega ao Plano e fecha", async ({ page }) => {
    await page.goto("/painel");
    await page.getByRole("button", { name: "Abrir menu" }).tap();
    const menu = page.getByRole("dialog");
    await expect(menu.getByRole("link", { name: "Plano" })).toBeVisible();
    await menu.getByRole("link", { name: "Interessados" }).tap();
    await expect(page).toHaveURL(/\/painel\/interessados$/);
    await expect(menu).toBeHidden();
  });

  test("telas do painel sem rolagem lateral", async ({ page }) => {
    for (const path of ["/painel", "/painel/imoveis", "/painel/interessados", "/painel/proprietarios", "/painel/relatorios", "/painel/plano"]) {
      await page.goto(path);
      await expect(page.locator(".animate-pulse")).toHaveCount(0);
      await expectNoHorizontalScroll(page);
    }
    for (const list of ["/painel/imoveis", "/painel/interessados", "/painel/proprietarios"]) {
      await page.goto(list);
      await page.locator(`main a[href^="${list}/"]:not([href$="/novo"])`).first().click();
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectNoHorizontalScroll(page);
    }
  });

  test("diálogo de arquivar abre dentro da tela e cancela", async ({ page }) => {
    await page.goto("/painel/interessados");
    await page.locator('main a[href^="/painel/interessados/"]:not([href$="/novo"])').first().click();
    await page.getByRole("button", { name: "Arquivar" }).tap();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toBeVisible();
    const box = await dialog.boundingBox();
    const width = page.viewportSize()!.width;
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    await dialog.getByRole("button", { name: "Cancelar" }).tap();
    await expect(dialog).toBeHidden();
  });
});

test.describe("portal no celular", () => {
  test.use({ storageState: accounts.owner.state });
  test("cabeçalho e lista cabem na tela", async ({ page }) => {
    await page.goto("/portal");
    await expect(page.getByRole("button", { name: "Sair" })).toBeInViewport();
    await expectNoHorizontalScroll(page);
  });
});

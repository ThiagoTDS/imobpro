// F3 (parte sem e-mail): o proprietário vê só os imóveis vinculados e não entra no painel.
// O convite e o aceite dependem do SMTP (ver docs/validacao-v1.md).
import { expect, test } from "@playwright/test";
import { accounts } from "./helpers";

test.use({ storageState: accounts.owner.state });

test("F3: portal lista os imóveis do proprietário e bloqueia o painel", async ({ page }) => {
  await page.goto("/portal");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const cards = page.locator('main a[href^="/portal/imoveis/"]');
  await expect(cards.first()).toBeVisible();

  await cards.first().click();
  await expect(page).toHaveURL(/\/portal\/imoveis\/[0-9a-f-]{36}$/);
  await expect(page.locator("main")).not.toContainText(/patrimonial/i);
  // Somente leitura: nada de formulário de edição no portal.
  await expect(page.getByRole("button", { name: /Salvar|Arquivar|Excluir/ })).toHaveCount(0);

  await page.goto("/painel/imoveis");
  await expect(page).toHaveURL(/\/portal$/);
});

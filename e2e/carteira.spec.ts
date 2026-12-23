// F2 (carteira) e F8 (exclusão controlada): proprietário → imóvel → vínculo → status → histórico → limpeza.
import { expect, test } from "@playwright/test";
import { accounts, archive, deleteForever, runId, selectOption } from "./helpers";

test.use({ storageState: accounts.broker.state });

test("F2: cadastra proprietário e imóvel, vincula, muda status e vê o histórico", async ({ page }) => {
  const id = runId();
  const ownerName = `Proprietário E2E ${id}`;
  const title = `Imóvel E2E ${id}`;

  await test.step("cadastra o proprietário", async () => {
    await page.goto("/painel/proprietarios/novo");
    await page.getByLabel("Nome completo ou razão social").fill(ownerName);
    await page.getByLabel("Telefone").fill("(19) 98888-7777");
    await page.getByRole("button", { name: "Cadastrar proprietário" }).click();
    await expect(page).toHaveURL(/\/painel\/proprietarios\/[0-9a-f-]{36}$/);
    await expect(page.getByRole("heading", { level: 1, name: ownerName })).toBeVisible();
  });
  const ownerUrl = page.url();

  await test.step("cadastra o imóvel", async () => {
    await page.goto("/painel/imoveis/novo");
    await page.getByLabel("Título").fill(title);
    await selectOption(page, "Tipo", "Apartamento");
    await selectOption(page, "Finalidade", "Venda");
    await page.getByLabel("Valor de venda (R$)").fill("450.000,00");
    await selectOption(page, "Estado", "SP");
    await page.getByLabel("Cidade").fill("Campinas");
    await page.getByLabel("Bairro").fill("Taquaral");
    await page.getByRole("button", { name: "Cadastrar imóvel" }).click();
    await expect(page).toHaveURL(/\/painel\/imoveis\/[0-9a-f-]{36}$/);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  });

  await test.step("vincula o proprietário", async () => {
    await page.getByPlaceholder("Buscar por nome ou CPF/CNPJ").fill(ownerName);
    await page.getByRole("button", { name: `Vincular ${ownerName}` }).click();
    await expect(page.getByRole("button", { name: `Desvincular ${ownerName}` })).toBeVisible();
  });

  await test.step("muda o status de venda e o histórico registra", async () => {
    await page.getByRole("group", { name: "Status de venda" }).getByRole("button", { name: "Reservado" }).click();
    await expect(page.getByRole("group", { name: "Status de venda" }).getByRole("button", { name: "Reservado" })).toHaveAttribute("aria-pressed", "true");
    const history = page.locator("#historico");
    await expect(history).toContainText("Reservado");
    await expect(history).toContainText(ownerName);
  });

  await test.step("desvincula e arquiva o imóvel (a movimentação de status impede a exclusão)", async () => {
    await page.getByRole("button", { name: `Desvincular ${ownerName}` }).click();
    const confirm = page.getByRole("alertdialog");
    if (await confirm.isVisible().catch(() => false)) await confirm.getByRole("button", { name: /Desvincular/ }).click();
    await expect(page.getByRole("button", { name: `Desvincular ${ownerName}` })).toHaveCount(0);
    await archive(page);
    await expect(page.getByText("Tem movimentações de status no histórico.")).toBeVisible();
    // shortcut: o imóvel arquivado fica na conta B a cada execução; não conta no limite de ativos.
  });

  await test.step("arquiva e exclui o proprietário sem vínculos", async () => {
    await page.goto(ownerUrl);
    await archive(page);
    await deleteForever(page, "EXCLUIR", /\/painel\/proprietarios\?arquivados=1$/);
    await expect(page.getByRole("link", { name: new RegExp(ownerName) })).toHaveCount(0);
  });
});

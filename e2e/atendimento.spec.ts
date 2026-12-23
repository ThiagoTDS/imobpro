// F4 (visitante na vitrine) e F5 (atendimento no painel), terminando com a exclusão do interessado (F8).
import { expect, test } from "@playwright/test";
import { BROKER_SLUG, accounts, archive, deleteForever, runId, selectOption } from "./helpers";

test("F4 + F5: visitante pede contato, corretor atende, registra e exclui", async ({ browser }) => {
  const id = runId();
  const visitorName = `Visitante E2E ${id}`;
  // Telefone novo a cada execução: um telefone já cadastrado vira "Novo contato" do mesmo interessado.
  const phone = `(11) 9${String(Date.now()).slice(-8, -4)}-${String(Date.now()).slice(-4)}`;

  await test.step("F4: vitrine anônima, filtro, detalhe, WhatsApp e formulário", async () => {
    const visitor = await browser.newContext({ locale: "pt-BR" });
    const page = await visitor.newPage();
    await page.goto(`/c/${BROKER_SLUG}`);
    await expect(page.getByRole("heading", { level: 1, name: "Imóveis disponíveis" })).toBeVisible();

    await page.getByText("Filtrar imóveis").click();
    await selectOption(page, "Finalidade", "Comprar");
    await page.getByRole("button", { name: "Buscar" }).click();
    await expect(page).toHaveURL(/finalidade=venda/);

    await page.getByRole("link", { name: /Imóvel da carteira B|Apartamento de alto padrão/ }).first().click();
    await expect(page).toHaveURL(new RegExp(`/c/${BROKER_SLUG}/imoveis/`));
    await expect(page.getByRole("link", { name: /WhatsApp/ }).first()).toHaveAttribute("href", /wa\.me\/5511900000002/);
    // Endereço e valor patrimonial nunca aparecem na vitrine.
    await expect(page.locator("body")).not.toContainText("Rua Privada de B");

    await page.getByLabel("Seu nome").fill(visitorName);
    await page.getByLabel("Telefone com DDD").fill(phone);
    await page.getByLabel("Mensagem (opcional)").fill("Teste automático: gostaria de visitar.");
    await page.getByRole("button", { name: "Quero ser contatado" }).click();
    await expect(page.getByRole("status")).toBeVisible();
    await visitor.close();
  });

  const context = await browser.newContext({ storageState: accounts.broker.state, locale: "pt-BR" });
  const page = await context.newPage();

  await test.step("F5: notificação leva ao interessado", async () => {
    await page.goto("/painel/notificacoes");
    await page.getByRole("button", { name: new RegExp(`Novo interessado: ${visitorName}`) }).first().click();
    await expect(page).toHaveURL(/\/painel\/interessados\/[0-9a-f-]{36}/);
    await expect(page.getByRole("heading", { level: 1, name: visitorName })).toBeVisible();
  });

  await test.step("F5: muda o status e registra uma observação", async () => {
    await selectOption(page, "Status do atendimento", "Em atendimento");
    // O select fica desabilitado enquanto a action salva.
    await expect(page.getByRole("combobox", { name: "Status do atendimento" })).toBeEnabled();
    await page.getByLabel("Registrar observação").fill("Liguei e agendamos visita.");
    await page.getByRole("button", { name: "Registrar", exact: true }).click();
    await expect(page.locator("ol li").getByText("Liguei e agendamos visita.")).toBeVisible();
    await page.reload();
    await expect(page.getByRole("combobox", { name: "Status do atendimento" })).toContainText("Em atendimento");
  });

  await test.step("F8: arquiva e exclui o interessado de teste", async () => {
    await archive(page);
    await deleteForever(page, "EXCLUIR", /\/painel\/interessados\?arquivados=1$/);
    await expect(page.getByRole("link", { name: new RegExp(visitorName) })).toHaveCount(0);
  });
  await context.close();
});

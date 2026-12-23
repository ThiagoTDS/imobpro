// Entra com as contas de teste pela tela de login e guarda a sessão para os outros testes.
import { expect, test as setup } from "@playwright/test";
import { accounts, type AccountName } from "./helpers";

for (const name of Object.keys(accounts) as AccountName[]) {
  setup(`login ${name}`, async ({ page }) => {
    const account = accounts[name];
    if (!account.email || !account.password) throw new Error(`Faltam as credenciais de ${name} no .env (rode scripts/seed-validacao.mjs).`);
    await page.goto(`/entrar?next=${encodeURIComponent(account.home)}`);
    await page.getByLabel("E-mail").fill(account.email);
    await page.getByLabel("Senha").fill(account.password);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(new RegExp(`${account.home}$`));
    await page.context().storageState({ path: account.state });
  });
}

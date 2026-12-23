import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

/** Contas criadas por scripts/seed-validacao.mjs; as senhas ficam só no .env. */
export const accounts = {
  broker: {
    email: process.env.ISOLATION_B_EMAIL,
    password: process.env.ISOLATION_B_PASSWORD,
    home: "/painel",
    state: "e2e/.auth/broker.json",
  },
  owner: {
    email: process.env.ISOLATION_OWNER_EMAIL,
    password: process.env.ISOLATION_OWNER_PASSWORD,
    home: "/portal",
    state: "e2e/.auth/owner.json",
  },
};
export type AccountName = keyof typeof accounts;

export const BROKER_SLUG = "vitrine-b-teste";

/** Sufixo único por execução, para achar os registros criados pelo teste. */
export const runId = () => Date.now().toString(36).slice(-6);

/** Escolhe uma opção num Select do shadcn (Radix) pelo rótulo do campo. */
export async function selectOption(page: Page, label: string | RegExp, option: string) {
  await page.getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

/** Arquiva pelo botão do topo do detalhe e confirma no diálogo. */
export async function archive(page: Page) {
  await page.getByRole("button", { name: "Arquivar" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Arquivar" }).click();
  await expect(page.getByRole("button", { name: "Reativar" })).toBeVisible();
}

/** Exclusão definitiva com a palavra de confirmação digitada (Spec 20). */
export async function deleteForever(page: Page, confirmWord: string, redirectTo: RegExp) {
  await page.getByRole("button", { name: "Excluir definitivamente" }).click();
  const dialog = page.getByRole("alertdialog");
  const confirm = dialog.getByRole("button", { name: "Excluir definitivamente" });
  await expect(confirm).toBeDisabled();
  await dialog.getByRole("textbox").fill(confirmWord);
  await confirm.click();
  await expect(page).toHaveURL(redirectTo);
}

/**
 * Violações do axe com impacto sério ou crítico (WCAG 2.1 A/AA). As moderadas e menores entram no
 * relatório do teste, mas não reprovam.
 */
export async function axeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return results.violations
    .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
    .map((violation) => ({
      rule: violation.id,
      impact: violation.impact,
      help: violation.help,
      targets: violation.nodes.slice(0, 3).map((node) => node.target.join(" ")),
    }));
}

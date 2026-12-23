/**
 * Regras da exclusão definitiva (Spec 20, D14) como funções puras sobre contagens.
 * As mesmas regras alimentam a tela e as actions; o banco confere de novo em private.purge_*.
 */
export type DeletionBlocker = { reason: string; href?: string };

const dateFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function propertyDeletionBlockers(
  propertyId: string,
  counts: { contracts: number; leads: number; statusMoves: number },
): DeletionBlocker[] {
  const blockers: DeletionBlocker[] = [];
  if (counts.contracts > 0) {
    blockers.push({
      reason: `Tem ${plural(counts.contracts, "contrato gerado", "contratos gerados")} (os contratos são documentos preservados).`,
      href: `/painel/contratos?imovel=${propertyId}`,
    });
  }
  if (counts.leads > 0) {
    blockers.push({ reason: `Está vinculado a ${plural(counts.leads, "interessado", "interessados")}.`, href: "/painel/interessados" });
  }
  if (counts.statusMoves > 0) {
    blockers.push({ reason: "Tem movimentações de status no histórico.", href: "#historico" });
  }
  return blockers;
}

export function ownerDeletionBlockers(propertyCodes: string[]): DeletionBlocker[] {
  if (propertyCodes.length === 0) return [];
  const label = propertyCodes.length === 1 ? "ao imóvel" : "aos imóveis";
  return [{ reason: `Está vinculado ${label} ${propertyCodes.join(", ")}. Desvincule antes.`, href: "#owner-properties" }];
}

export function leadDeletionBlockers(contracts: { id: string; createdAt: Date }[]): DeletionBlocker[] {
  return contracts.map((contract) => ({
    reason: `Aparece no contrato de ${dateFormat.format(contract.createdAt)}. Use "Anonimizar dados" para atender um pedido de exclusão.`,
    href: `/painel/contratos/${contract.id}`,
  }));
}

import {
  includesRent,
  includesSale,
  RENT_STATUS_VALUES,
  SALE_STATUS_VALUES,
  type CommercialStatus,
  type Purpose,
} from "@/lib/property-options";

/*
 * Regras de status por modalidade (Spec 09). Venda e aluguel são independentes:
 * mudar uma nunca altera a outra. Seguro para client e server.
 */

export type Modality = "sale" | "rent";

/** Status que cada modalidade aceita (vendido só na venda, alugado só no aluguel). */
export const MODALITY_STATUSES: Record<Modality, readonly CommercialStatus[]> = {
  sale: SALE_STATUS_VALUES,
  rent: RENT_STATUS_VALUES,
};

export const MODALITY_LABELS: Record<Modality, string> = { sale: "Venda", rent: "Aluguel" };

export function includesModality(purpose: Purpose, modality: Modality) {
  return modality === "sale" ? includesSale(purpose) : includesRent(purpose);
}

export function isStatusAllowed(modality: Modality, status: string): status is CommercialStatus {
  return (MODALITY_STATUSES[modality] as readonly string[]).includes(status);
}

type ListableProperty = {
  purpose: Purpose;
  saleStatus: CommercialStatus | null;
  rentStatus: CommercialStatus | null;
  isPublished: boolean;
  archivedAt: Date | null;
};

/**
 * O imóvel aparece como disponível nessa modalidade (vitrine e filtros públicos, Fase 4)?
 * Exige autorização de divulgação, não estar arquivado, a finalidade incluir a modalidade e status "disponível".
 * Alugado nunca aparece para aluguel; vendido nunca aparece para venda.
 */
export function isListedFor(property: ListableProperty, modality: Modality) {
  if (!property.isPublished || property.archivedAt) return false;
  if (!includesModality(property.purpose, modality)) return false;
  const status = modality === "sale" ? property.saleStatus : property.rentStatus;
  return status === "available";
}

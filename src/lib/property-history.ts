import { formatBrl } from "@/lib/money";
import { PURPOSE_LABELS, STATUS_LABELS, type CommercialStatus, type Purpose } from "@/lib/property-options";

/*
 * Histórico de movimentações dos imóveis (Spec 10). Seguro para client e server.
 * Os valores gravados em old_value/new_value são primitivos (string/boolean/null) ou {ownerId, name}.
 */

export type HistoryEventName =
  | "created"
  | "price_changed"
  | "status_changed"
  | "purpose_changed"
  | "owner_linked"
  | "owner_unlinked"
  | "published"
  | "unpublished"
  | "archived"
  | "unarchived"
  | "contract_generated";

export type HistoryEntry = {
  event: HistoryEventName;
  field?: string | null;
  oldValue?: unknown;
  newValue?: unknown;
};

/** Campos do imóvel que geram histórico quando mudam. */
export type TrackedPropertyState = {
  purpose: Purpose;
  salePrice: string | null;
  rentPrice: string | null;
  patrimonialValue: string | null;
  saleStatus: CommercialStatus | null;
  rentStatus: CommercialStatus | null;
  isPublished: boolean;
};

const PRICE_FIELDS = ["salePrice", "rentPrice", "patrimonialValue"] as const;
const STATUS_FIELDS = ["saleStatus", "rentStatus"] as const;

/** "650000.00" e "650000" são o mesmo valor; null só é igual a null. */
const samePrice = (a: string | null, b: string | null) => (a === null || b === null ? a === b : Number(a) === Number(b));

/** Eventos de uma alteração do imóvel: preços, status por modalidade, finalidade e divulgação. */
export function diffPropertyChanges(before: TrackedPropertyState, after: TrackedPropertyState): HistoryEntry[] {
  const entries: HistoryEntry[] = [];

  if (before.purpose !== after.purpose) {
    entries.push({ event: "purpose_changed", field: "purpose", oldValue: before.purpose, newValue: after.purpose });
  }
  for (const field of PRICE_FIELDS) {
    if (!samePrice(before[field], after[field])) {
      entries.push({ event: "price_changed", field, oldValue: before[field], newValue: after[field] });
    }
  }
  for (const field of STATUS_FIELDS) {
    if (before[field] !== after[field]) {
      entries.push({ event: "status_changed", field, oldValue: before[field], newValue: after[field] });
    }
  }
  if (before.isPublished !== after.isPublished) {
    entries.push({ event: after.isPublished ? "published" : "unpublished" });
  }
  return entries;
}

const FIELD_LABELS: Record<string, string> = {
  salePrice: "Valor de venda",
  rentPrice: "Aluguel mensal",
  patrimonialValue: "Valor patrimonial",
  saleStatus: "Status de venda",
  rentStatus: "Status de aluguel",
};

const ownerName = (value: unknown) =>
  value && typeof value === "object" && "name" in value ? String((value as { name: unknown }).name) : "proprietário";

const price = (value: unknown) => (value === null || value === undefined ? "sem valor" : formatBrl(String(value)));
const status = (value: unknown) => (value ? (STATUS_LABELS[String(value)] ?? String(value)) : "sem status");
const purpose = (value: unknown) => PURPOSE_LABELS[String(value)] ?? String(value);

/** Texto do evento para a linha do tempo, e se ele é uma movimentação (venda ou locação concluída). */
export function describeHistoryEntry(entry: HistoryEntry): { text: string; isMovement: boolean } {
  switch (entry.event) {
    case "created":
      return { text: "Imóvel cadastrado", isMovement: false };
    case "price_changed":
      return {
        text: `${FIELD_LABELS[entry.field ?? ""] ?? "Valor"}: ${price(entry.oldValue)} → ${price(entry.newValue)}`,
        isMovement: false,
      };
    case "status_changed":
      return {
        text: `${FIELD_LABELS[entry.field ?? ""] ?? "Status"}: ${status(entry.oldValue)} → ${status(entry.newValue)}`,
        isMovement: entry.newValue === "sold" || entry.newValue === "rented",
      };
    case "purpose_changed":
      return { text: `Finalidade: ${purpose(entry.oldValue)} → ${purpose(entry.newValue)}`, isMovement: false };
    case "owner_linked":
      return { text: `Proprietário vinculado: ${ownerName(entry.newValue)}`, isMovement: false };
    case "owner_unlinked":
      return { text: `Proprietário desvinculado: ${ownerName(entry.oldValue)}`, isMovement: false };
    case "published":
      return { text: "Divulgação na vitrine autorizada", isMovement: false };
    case "unpublished":
      return { text: "Divulgação na vitrine retirada", isMovement: false };
    case "archived":
      return { text: "Imóvel arquivado", isMovement: false };
    case "unarchived":
      return { text: "Imóvel reativado", isMovement: false };
    case "contract_generated":
      return { text: "Contrato gerado", isMovement: false };
  }
}

import { z } from "zod";
import { LEAD_STATUS_VALUES } from "@/lib/lead-options";
import { COMMERCIAL_STATUS_VALUES, PROPERTY_TYPE_VALUES } from "@/lib/property-options";

/*
 * Parâmetros dos relatórios (Spec 17), lidos da URL pela tela e pela exportação com o mesmo schema.
 * Campo inválido cai no padrão (.catch), exceto o tipo, que decide 400 na exportação.
 */
export const REPORT_TYPES = [
  ["proprietario", "Imóveis por proprietário"],
  ["situacao", "Situação dos imóveis"],
  ["patrimonio", "Patrimonial"],
  ["interessados", "Interessados e conversões"],
  ["contratos", "Contratos gerados"],
] as const;
export type ReportType = (typeof REPORT_TYPES)[number][0];
export const REPORT_TYPE_LABELS = Object.fromEntries(REPORT_TYPES) as Record<ReportType, string>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const optionalId = z.string().regex(UUID).optional().catch(undefined);
const optionalEnum = <T extends readonly [string, ...string[]]>(values: T) => z.enum(values).optional().catch(undefined);
const flag = z.literal("1").optional().catch(undefined);
const isoDate = z.iso.date().optional().catch(undefined);

export const reportParamsSchema = z.object({
  proprietario: optionalId,
  imovel: optionalId,
  arquivados: flag,
  modalidade: optionalEnum(["sale", "rent"] as const),
  venda: optionalEnum(COMMERCIAL_STATUS_VALUES),
  aluguel: optionalEnum(COMMERCIAL_STATUS_VALUES),
  publicado: optionalEnum(["sim", "nao"] as const),
  tipoImovel: optionalEnum(PROPERTY_TYPE_VALUES),
  cidade: z.string().trim().max(80).optional().catch(undefined),
  origem: optionalEnum(["showcase", "manual"] as const),
  status: optionalEnum(LEAD_STATUS_VALUES),
  tipoContrato: optionalEnum(["sale", "rent"] as const),
  de: isoDate,
  ate: isoDate,
});

export type ReportParams = z.output<typeof reportParamsSchema>;

const DAY = 86_400_000;
const MAX_PERIOD_DAYS = 731; // 24 meses
const today = () => new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10); // data de hoje em Brasília

/**
 * Período no fuso de Brasília: padrão últimos 30 dias, no máximo 24 meses, início <= fim.
 * shortcut: offset fixo -03:00 (o Brasil não tem horário de verão desde 2019); usar Temporal se voltar.
 */
export function resolvePeriod(params: Pick<ReportParams, "de" | "ate">) {
  const end = params.ate ?? today();
  let start = params.de ?? new Date(Date.parse(end) - 29 * DAY).toISOString().slice(0, 10);
  if (start > end) start = end;
  if ((Date.parse(end) - Date.parse(start)) / DAY > MAX_PERIOD_DAYS) {
    start = new Date(Date.parse(end) - MAX_PERIOD_DAYS * DAY).toISOString().slice(0, 10);
  }
  return { start, end, from: new Date(`${start}T00:00:00-03:00`), to: new Date(`${end}T23:59:59.999-03:00`) };
}

export function parseReportParams(params: Record<string, string | string[] | undefined>) {
  const flat = Object.fromEntries(
    Object.entries(params)
      .map(([key, value]) => [key, Array.isArray(value) ? value[0] : value])
      .filter(([, value]) => value !== undefined && value !== "" && value !== "all"),
  );
  const type = REPORT_TYPES.some(([value]) => value === flat.tipo) ? (flat.tipo as ReportType) : null;
  return { type, params: reportParamsSchema.parse(flat) };
}

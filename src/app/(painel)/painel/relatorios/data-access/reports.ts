import "server-only";
import { and, asc, desc, eq, gte, ilike, inArray, isNull, lte, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { contracts, leadProperties, leads, owners, properties, propertyOwners } from "@/db/schema";
import { CONTRACT_TYPE_LABELS } from "@/lib/contracts";
import { formatPhone } from "@/lib/format";
import { LEAD_SOURCE_LABELS, LEAD_STATUS_LABELS, LEAD_STATUSES } from "@/lib/lead-options";
import { formatBrl } from "@/lib/money";
import { PROPERTY_TYPE_LABELS, PURPOSE_LABELS, STATUS_LABELS } from "@/lib/property-options";
import type { PropertyFilters } from "@/lib/property-filters";
import { requireBroker } from "@/lib/session";
import { buildPropertyWhere } from "../../imoveis/data-access/property-where";
import { REPORT_TYPE_LABELS, resolvePeriod, type ReportParams, type ReportType } from "../report-params";

/*
 * Relatórios (Spec 17). Uma única função de dados alimenta a tela, o PDF e o Excel, então o arquivo
 * exportado tem as mesmas linhas e totais da tela. Tudo filtrado pela carteira da sessão.
 */

// shortcut: limite fixo de linhas por relatório; paginar ou gerar em segundo plano se carteiras passarem disso.
export const REPORT_ROW_LIMIT = 5000;

export type ReportColumn = { key: string; label: string; kind: "text" | "money" | "date" | "number" };
export type ReportCell = string | number | Date | null;
export type Report = {
  type: ReportType;
  title: string;
  /** Filtros aplicados, em texto, para a tela e o cabeçalho dos arquivos. */
  filters: [string, string][];
  summary: [string, string][];
  /** Explicação de critérios (ex.: fórmula da taxa de conversão). */
  notes: string[];
  columns: ReportColumn[];
  rows: Record<string, ReportCell>[];
  truncated: boolean;
};

const dateFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });
const brDate = (iso: string) => iso.split("-").reverse().join("/");
const statusLabel = (value: string | null) => (value ? STATUS_LABELS[value] : "—");

const PROPERTY_COLUMNS: ReportColumn[] = [
  { key: "code", label: "Código", kind: "text" },
  { key: "title", label: "Título", kind: "text" },
  { key: "type", label: "Tipo", kind: "text" },
  { key: "location", label: "Bairro/cidade", kind: "text" },
  { key: "purpose", label: "Finalidade", kind: "text" },
  { key: "saleStatus", label: "Status venda", kind: "text" },
  { key: "rentStatus", label: "Status aluguel", kind: "text" },
  { key: "salePrice", label: "Valor de venda", kind: "money" },
  { key: "rentPrice", label: "Aluguel mensal", kind: "money" },
  { key: "patrimonialValue", label: "Valor patrimonial", kind: "money" },
];

/** Filtro de imóveis com opção de incluir os arquivados (buildPropertyWhere trata um lado por vez). */
function propertyWhere(brokerId: string, filters: Partial<PropertyFilters>, includeArchived: boolean) {
  const active = buildPropertyWhere(brokerId, { ...filters, archived: false });
  return includeArchived ? or(active, buildPropertyWhere(brokerId, { ...filters, archived: true }))! : active;
}

async function propertyRows(where: SQL, extra: SQL[] = []) {
  const rows = await db
    .select({
      id: properties.id,
      code: properties.code,
      title: properties.title,
      type: properties.type,
      neighborhood: properties.neighborhood,
      city: properties.city,
      state: properties.state,
      purpose: properties.purpose,
      saleStatus: properties.saleStatus,
      rentStatus: properties.rentStatus,
      salePrice: properties.salePrice,
      rentPrice: properties.rentPrice,
      patrimonialValue: properties.patrimonialValue,
      archivedAt: properties.archivedAt,
    })
    .from(properties)
    .where(and(where, ...extra))
    .orderBy(asc(properties.code))
    .limit(REPORT_ROW_LIMIT + 1);

  return {
    truncated: rows.length > REPORT_ROW_LIMIT,
    raw: rows.slice(0, REPORT_ROW_LIMIT),
    rows: rows.slice(0, REPORT_ROW_LIMIT).map((p) => ({
      code: p.code,
      title: p.archivedAt ? `${p.title} (arquivado)` : p.title,
      type: PROPERTY_TYPE_LABELS[p.type],
      location: `${p.neighborhood}, ${p.city}/${p.state}`,
      purpose: PURPOSE_LABELS[p.purpose],
      saleStatus: statusLabel(p.saleStatus),
      rentStatus: statusLabel(p.rentStatus),
      // Valor de modalidade sem status (não oferecida) não aparece.
      salePrice: p.saleStatus ? p.salePrice : null,
      rentPrice: p.rentStatus ? p.rentPrice : null,
      patrimonialValue: p.patrimonialValue,
    })),
  };
}

/** Somas no banco (numeric => texto), com os mesmos critérios do dashboard (D11). */
async function propertyTotals(where: SQL) {
  const [totals] = await db
    .select({
      count: sql<number>`count(*)::int`,
      patrimonial: sql<string | null>`sum(${properties.patrimonialValue})`,
      patrimonialCount: sql<number>`(count(${properties.patrimonialValue}))::int`,
      salePotential: sql<string | null>`sum(${properties.salePrice}) filter (where ${properties.saleStatus} = 'available')`,
      rentPotential: sql<string | null>`sum(${properties.rentPrice}) filter (where ${properties.rentStatus} = 'available')`,
    })
    .from(properties)
    .where(where);
  return totals;
}

async function ownerName(brokerId: string, ownerId: string | undefined) {
  if (!ownerId) return null;
  const owner = await db.query.owners.findFirst({ columns: { name: true }, where: and(eq(owners.id, ownerId), eq(owners.brokerId, brokerId)) });
  // Proprietário de outra carteira: relatório vazio, nunca dados de outro corretor.
  return owner?.name ?? "não encontrado";
}

async function propertyLabel(brokerId: string, propertyId: string | undefined) {
  if (!propertyId) return null;
  const property = await db.query.properties.findFirst({
    columns: { code: true, title: true },
    where: and(eq(properties.id, propertyId), eq(properties.brokerId, brokerId)),
  });
  return property ? `${property.code} – ${property.title}` : "não encontrado";
}

export async function getReport(type: ReportType, params: ReportParams): Promise<Report> {
  const { broker } = await requireBroker();
  const base = { type, title: REPORT_TYPE_LABELS[type], notes: [] as string[] };
  const includeArchived = params.arquivados === "1";

  switch (type) {
    case "proprietario": {
      const name = await ownerName(broker.id, params.proprietario);
      if (!params.proprietario) {
        // Resumo de todos: imóveis por proprietário ativo, contando vínculos.
        const rows = await db
          .select({ name: owners.name, total: sql<number>`count(${properties.id})::int` })
          .from(owners)
          .leftJoin(propertyOwners, and(eq(propertyOwners.ownerId, owners.id), eq(propertyOwners.brokerId, broker.id)))
          .leftJoin(properties, and(eq(properties.id, propertyOwners.propertyId), includeArchived ? undefined : isNull(properties.archivedAt)))
          .where(and(eq(owners.brokerId, broker.id), isNull(owners.archivedAt)))
          .groupBy(owners.id, owners.name)
          .orderBy(desc(sql`count(${properties.id})`), asc(owners.name))
          .limit(REPORT_ROW_LIMIT + 1);
        return {
          ...base,
          filters: [["Arquivados", includeArchived ? "incluídos" : "não incluídos"]],
          summary: [["Proprietários ativos", String(Math.min(rows.length, REPORT_ROW_LIMIT))]],
          notes: ["Um imóvel com mais de um proprietário conta para cada um. Escolha um proprietário para ver os imóveis dele."],
          columns: [
            { key: "name", label: "Proprietário", kind: "text" },
            { key: "total", label: "Imóveis", kind: "number" },
          ],
          rows: rows.slice(0, REPORT_ROW_LIMIT),
          truncated: rows.length > REPORT_ROW_LIMIT,
        };
      }
      const where = propertyWhere(broker.id, { ownerId: params.proprietario }, includeArchived);
      const [list, totals] = await Promise.all([propertyRows(where), propertyTotals(where)]);
      // Coproprietários: os outros donos de cada imóvel listado.
      const ids = list.raw.map((p) => p.id);
      const coOwners = ids.length
        ? await db
            .select({ propertyId: propertyOwners.propertyId, name: owners.name })
            .from(propertyOwners)
            .innerJoin(owners, eq(owners.id, propertyOwners.ownerId))
            .where(and(eq(propertyOwners.brokerId, broker.id), inArray(propertyOwners.propertyId, ids)))
        : [];
      return {
        ...base,
        filters: [
          ["Proprietário", name ?? ""],
          ["Arquivados", includeArchived ? "incluídos" : "não incluídos"],
        ],
        summary: [
          ["Imóveis", String(totals.count)],
          ["Valor patrimonial", formatBrl(totals.patrimonial ?? "0")],
          ["Potencial de venda", formatBrl(totals.salePotential ?? "0")],
          ["Potencial de aluguel (mensal)", formatBrl(totals.rentPotential ?? "0")],
        ],
        columns: [...PROPERTY_COLUMNS, { key: "coOwners", label: "Coproprietários", kind: "text" }],
        rows: list.raw.map((p, index) => ({
          ...list.rows[index],
          coOwners:
            coOwners
              .filter((co) => co.propertyId === p.id && co.name !== name)
              .map((co) => co.name)
              .join(", ") || "—",
        })),
        truncated: list.truncated,
      };
    }

    case "situacao": {
      const extra: SQL[] = [];
      if (params.publicado) extra.push(eq(properties.isPublished, params.publicado === "sim"));
      const where = buildPropertyWhere(broker.id, {
        modality: params.modalidade ?? null,
        saleStatus: params.venda ?? null,
        rentStatus: params.aluguel ?? null,
      });
      const list = await propertyRows(where, extra);
      const countBy = (field: "saleStatus" | "rentStatus") =>
        Object.entries(
          list.raw.reduce<Record<string, number>>((acc, p) => {
            if (p[field]) acc[p[field]!] = (acc[p[field]!] ?? 0) + 1;
            return acc;
          }, {}),
        ).map(([status, total]): [string, string] => [`${field === "saleStatus" ? "Venda" : "Aluguel"}: ${STATUS_LABELS[status]}`, String(total)]);
      return {
        ...base,
        filters: [
          ["Finalidade", params.modalidade === "sale" ? "Venda" : params.modalidade === "rent" ? "Aluguel" : "Todas"],
          ["Status de venda", params.venda ? STATUS_LABELS[params.venda] : "Qualquer"],
          ["Status de aluguel", params.aluguel ? STATUS_LABELS[params.aluguel] : "Qualquer"],
          ["Publicado", params.publicado === "sim" ? "Sim" : params.publicado === "nao" ? "Não" : "Qualquer"],
        ],
        summary: [["Imóveis", String(list.rows.length)], ...countBy("saleStatus"), ...countBy("rentStatus")],
        notes: ["Imóveis arquivados não entram. Um imóvel de venda e aluguel conta em cada modalidade."],
        columns: PROPERTY_COLUMNS,
        rows: list.rows,
        truncated: list.truncated,
      };
    }

    case "patrimonio": {
      const extra: SQL[] = [];
      if (params.tipoImovel) extra.push(eq(properties.type, params.tipoImovel));
      // Cidade exata sem diferenciar maiúsculas (curingas do LIKE escapados).
      if (params.cidade) extra.push(ilike(properties.city, params.cidade.replace(/[\\%_]/g, "\\$&")));
      const where = and(propertyWhere(broker.id, { ownerId: params.proprietario ?? null }, includeArchived), ...extra)!;
      const [list, totals, name] = await Promise.all([propertyRows(where), propertyTotals(where), ownerName(broker.id, params.proprietario)]);
      return {
        ...base,
        filters: [
          ["Proprietário", name ?? "Todos"],
          ["Tipo", params.tipoImovel ? PROPERTY_TYPE_LABELS[params.tipoImovel] : "Todos"],
          ["Cidade", params.cidade ?? "Todas"],
          ["Arquivados", includeArchived ? "incluídos" : "não incluídos"],
        ],
        summary: [
          ["Imóveis", String(totals.count)],
          ["Valor patrimonial cadastrado", `${formatBrl(totals.patrimonial ?? "0")} (${totals.patrimonialCount} com valor)`],
          ["Potencial de venda", formatBrl(totals.salePotential ?? "0")],
          ["Potencial de aluguel (mensal)", formatBrl(totals.rentPotential ?? "0")],
        ],
        notes: ["Potenciais: soma dos valores das modalidades com status “Disponível”. Venda e aluguel nunca são somados."],
        columns: PROPERTY_COLUMNS,
        rows: list.rows,
        truncated: list.truncated,
      };
    }

    case "interessados": {
      const period = resolvePeriod(params);
      const conditions: SQL[] = [eq(leads.brokerId, broker.id), gte(leads.createdAt, period.from), lte(leads.createdAt, period.to)];
      if (params.origem) conditions.push(eq(leads.source, params.origem));
      if (params.status) conditions.push(eq(leads.status, params.status));
      if (params.imovel) {
        conditions.push(
          sql`exists (select 1 from ${leadProperties} where ${leadProperties.leadId} = ${leads.id} and ${leadProperties.propertyId} = ${params.imovel} and ${leadProperties.brokerId} = ${broker.id})`,
        );
      }
      const [rows, property] = await Promise.all([
        db
          .select({
            name: leads.name,
            phone: leads.phone,
            status: leads.status,
            source: leads.source,
            createdAt: leads.createdAt,
            lastContactAt: leads.lastContactAt,
          })
          .from(leads)
          .where(and(...conditions))
          .orderBy(desc(leads.createdAt))
          .limit(REPORT_ROW_LIMIT + 1),
        propertyLabel(broker.id, params.imovel),
      ]);
      const list = rows.slice(0, REPORT_ROW_LIMIT);
      const total = list.length;
      const converted = list.filter((lead) => lead.status === "converted").length;
      const rate = total ? `${((converted / total) * 100).toFixed(1).replace(".", ",")}%` : "—";
      const count = (predicate: (lead: (typeof list)[number]) => boolean) => String(list.filter(predicate).length);
      return {
        ...base,
        filters: [
          ["Período (cadastro)", `${brDate(period.start)} a ${brDate(period.end)}`],
          ["Origem", params.origem ? LEAD_SOURCE_LABELS[params.origem] : "Todas"],
          ["Status", params.status ? LEAD_STATUS_LABELS[params.status] : "Todos"],
          ["Imóvel", property ?? "Todos"],
        ],
        summary: [
          ["Total", String(total)],
          ["Taxa de conversão", rate],
          ...LEAD_STATUSES.map(([value, label]): [string, string] => [label, count((lead) => lead.status === value)]),
          ["Pela vitrine", count((lead) => lead.source === "showcase")],
          ["Cadastro manual", count((lead) => lead.source === "manual")],
        ],
        notes: ["Taxa de conversão = interessados com status “Convertido” ÷ total de interessados cadastrados no período."],
        columns: [
          { key: "name", label: "Nome", kind: "text" },
          { key: "phone", label: "Telefone", kind: "text" },
          { key: "status", label: "Status", kind: "text" },
          { key: "source", label: "Origem", kind: "text" },
          { key: "createdAt", label: "Cadastro", kind: "date" },
          { key: "lastContactAt", label: "Último contato", kind: "date" },
        ],
        rows: list.map((lead) => ({
          name: lead.name,
          phone: formatPhone(lead.phone),
          status: LEAD_STATUS_LABELS[lead.status],
          source: LEAD_SOURCE_LABELS[lead.source],
          createdAt: lead.createdAt,
          lastContactAt: lead.lastContactAt,
        })),
        truncated: rows.length > REPORT_ROW_LIMIT,
      };
    }

    case "contratos": {
      const period = resolvePeriod(params);
      const conditions: SQL[] = [eq(contracts.brokerId, broker.id), gte(contracts.createdAt, period.from), lte(contracts.createdAt, period.to)];
      if (params.tipoContrato) conditions.push(eq(contracts.type, params.tipoContrato));
      if (params.imovel) conditions.push(eq(contracts.propertyId, params.imovel));
      const [rows, property] = await Promise.all([
        db
          .select({
            createdAt: contracts.createdAt,
            type: contracts.type,
            code: properties.code,
            title: properties.title,
            counterpartyName: contracts.counterpartyName,
            createdByName: contracts.createdByName,
          })
          .from(contracts)
          .innerJoin(properties, eq(properties.id, contracts.propertyId))
          .where(and(...conditions))
          .orderBy(desc(contracts.createdAt))
          .limit(REPORT_ROW_LIMIT + 1),
        propertyLabel(broker.id, params.imovel),
      ]);
      const list = rows.slice(0, REPORT_ROW_LIMIT);
      return {
        ...base,
        filters: [
          ["Período", `${brDate(period.start)} a ${brDate(period.end)}`],
          ["Tipo", params.tipoContrato ? CONTRACT_TYPE_LABELS[params.tipoContrato] : "Todos"],
          ["Imóvel", property ?? "Todos"],
        ],
        summary: [
          ["Contratos", String(list.length)],
          ["Compra e venda", String(list.filter((c) => c.type === "sale").length)],
          ["Locação", String(list.filter((c) => c.type === "rent").length)],
        ],
        notes: ["Só o nome da contraparte: CPF e demais dados pessoais ficam apenas no contrato."],
        columns: [
          { key: "createdAt", label: "Data", kind: "date" },
          { key: "type", label: "Tipo", kind: "text" },
          { key: "property", label: "Imóvel", kind: "text" },
          { key: "counterpartyName", label: "Contraparte", kind: "text" },
          { key: "createdByName", label: "Responsável", kind: "text" },
        ],
        rows: list.map((c) => ({
          createdAt: c.createdAt,
          type: CONTRACT_TYPE_LABELS[c.type],
          property: `${c.code} – ${c.title}`,
          counterpartyName: c.counterpartyName,
          createdByName: c.createdByName,
        })),
        truncated: rows.length > REPORT_ROW_LIMIT,
      };
    }
  }
}

/** Opções dos selects de filtro: proprietários e imóveis ativos da carteira. */
export async function getReportOptions() {
  const { broker } = await requireBroker();
  const [ownerOptions, propertyOptions] = await Promise.all([
    db.select({ id: owners.id, name: owners.name }).from(owners).where(and(eq(owners.brokerId, broker.id), isNull(owners.archivedAt))).orderBy(asc(owners.name)).limit(500),
    db
      .select({ id: properties.id, code: properties.code, title: properties.title })
      .from(properties)
      .where(eq(properties.brokerId, broker.id))
      .orderBy(asc(properties.code))
      .limit(500),
  ]);
  return { owners: ownerOptions, properties: propertyOptions };
}

/** Texto de uma célula para tela e PDF (no Excel, dinheiro e data vão como número e data). */
export function formatCell(value: ReportCell, kind: ReportColumn["kind"]) {
  if (value === null || value === "") return "—";
  if (kind === "money") return formatBrl(String(value));
  if (kind === "date" && value instanceof Date) return dateFormat.format(value);
  return String(value);
}

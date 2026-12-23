import { Suspense } from "react";
import type { Metadata } from "next";
import { MessageCircleIcon } from "lucide-react";
import { PageSkeleton } from "@/components/loading-skeleton";
import { PageHeader } from "@/components/page-header";
import { ArchiveToggle } from "@/components/archive-toggle";
import { ArchivedBanner } from "@/components/archived-banner";
import { DeletionZone } from "@/components/deletion-zone";
import { TypedConfirmButton } from "@/components/typed-confirm-button";
import { db } from "@/db";
import { getLeadDeletionBlockers } from "@/lib/deletion";
import { requireBroker } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { LEAD_SOURCE_LABELS } from "@/lib/lead-options";
import { whatsappLink } from "@/lib/whatsapp";
import { anonymizeLead, deleteLead } from "../actions/delete-lead";
import { setLeadArchived } from "../actions/lead-tracking";
import { BackToLeads } from "../_components/back-link";
import { LeadForm } from "../_components/lead-form";
import { LeadNoteForm } from "../_components/lead-note-form";
import { LeadPropertiesCard } from "../_components/lead-properties-card";
import { LeadStatusSelect } from "../_components/lead-status-select";
import { LeadTimeline } from "../_components/lead-timeline";
import { getLead, getLeadActivities, getLeadProperties } from "../data-access/get-lead";

export const metadata: Metadata = { title: "Interessado" };

const dateFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });

/** Lê a sessão e o interessado: renderizado dentro de Suspense. */
async function LeadDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const lead = await getLead(id);
  const isArchived = lead.archivedAt !== null;
  const { broker } = await requireBroker();
  const [leadProperties, activities, blockers] = await Promise.all([
    getLeadProperties(lead.id),
    getLeadActivities(lead.id),
    isArchived ? getLeadDeletionBlockers(db, broker.id, lead.id) : [],
  ]);
  // Anonimizado: sem telefone (só a anonimização o apaga, 0017).
  const isAnonymized = lead.phone === null;

  return (
    <>
      <PageHeader
        title={lead.name}
        description={`${LEAD_SOURCE_LABELS[lead.source]}, cadastrado em ${dateFormat.format(lead.createdAt)}.`}
        actions={
          <>
            {lead.phone && (
              <Button asChild variant="outline">
                <a href={whatsappLink(lead.phone)} target="_blank" rel="noopener noreferrer">
                  <MessageCircleIcon aria-hidden="true" />
                  Chamar no WhatsApp
                </a>
              </Button>
            )}
            <ArchiveToggle
              isArchived={isArchived}
              action={setLeadArchived.bind(null, lead.id, !isArchived)}
              title={isArchived ? "Reativar este interessado?" : "Arquivar este interessado?"}
              notes={
                isArchived
                  ? ["Volta para a lista principal e pode receber novos atendimentos."]
                  : ["Sai da lista principal; fica no filtro Arquivados, só para consulta.", "O histórico de atendimento é preservado."]
              }
            />
          </>
        }
      />
      {lead.archivedAt && <ArchivedBanner archivedAt={lead.archivedAt} />}

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="space-y-10">
          <section aria-labelledby="lead-status">
            <h2 id="lead-status" className="mb-3 text-xl font-semibold">
              Status do atendimento
            </h2>
            {/* Arquivado é somente leitura (D13); o servidor também recusa. */}
            <fieldset disabled={isArchived} className="min-w-0">
              <LeadStatusSelect leadId={lead.id} status={lead.status} />
            </fieldset>
          </section>

          <section aria-labelledby="lead-activities">
            <h2 id="lead-activities" className="mb-4 text-xl font-semibold">
              Atendimento
            </h2>
            {!isArchived && <LeadNoteForm leadId={lead.id} />}
            <LeadTimeline items={activities} />
          </section>
        </div>

        <div className="space-y-10">
          <fieldset disabled={isArchived} className="min-w-0">
            <LeadPropertiesCard leadId={lead.id} {...leadProperties} />
          </fieldset>
          <section aria-labelledby="lead-data">
            <h2 id="lead-data" className="mb-4 text-xl font-semibold">
              Dados de contato
            </h2>
            {/* key: depois de salvar, o formulário remonta com os valores normalizados pelo servidor. */}
            <fieldset disabled={isArchived} className="min-w-0">
              <LeadForm key={lead.updatedAt.toISOString()} lead={{ id: lead.id, name: lead.name, phone: lead.phone, email: lead.email }} />
            </fieldset>
          </section>
        </div>
      </div>

      {isArchived && (
        <DeletionZone
          blockers={blockers}
          description={
            isAnonymized
              ? "Os dados pessoais deste interessado já foram anonimizados."
              : "Excluir serve para cadastro feito por engano. Para um pedido de exclusão de dados (LGPD), use Anonimizar: os contratos guardam os dados da época por obrigação legal."
          }
        >
          {blockers.length === 0 && (
            <TypedConfirmButton
              label="Excluir definitivamente"
              title="Excluir este interessado definitivamente?"
              items={["O cadastro, o histórico de atendimento e os vínculos com imóveis.", "Os avisos sobre ele no painel."]}
              confirmWord="EXCLUIR"
              action={deleteLead.bind(null, lead.id)}
              redirectTo="/painel/interessados?arquivados=1"
            />
          )}
          {!isAnonymized && (
            <TypedConfirmButton
              label="Anonimizar dados"
              title="Anonimizar os dados deste interessado?"
              items={[
                "Nome, telefone e e-mail são apagados; o registro passa a se chamar “Interessado anonimizado”.",
                "Mensagens e observações do atendimento são apagadas; datas e status ficam.",
                "Contratos gerados não mudam: guardam os dados da época por obrigação legal e execução do contrato.",
              ]}
              confirmWord="ANONIMIZAR"
              action={anonymizeLead.bind(null, lead.id)}
            />
          )}
        </DeletionZone>
      )}
    </>
  );
}

export default function InteressadoPage({ params }: PageProps<"/painel/interessados/[id]">) {
  return (
    <>
      <BackToLeads />
      <Suspense fallback={<PageSkeleton rows={6} />}>
        <LeadDetail params={params} />
      </Suspense>
    </>
  );
}

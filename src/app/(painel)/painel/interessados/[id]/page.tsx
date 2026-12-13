import { Suspense } from "react";
import type { Metadata } from "next";
import { MessageCircleIcon } from "lucide-react";
import { PageSkeleton } from "@/components/loading-skeleton";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LEAD_SOURCE_LABELS } from "@/lib/lead-options";
import { whatsappLink } from "@/lib/whatsapp";
import { ArchiveLeadButton } from "../_components/archive-lead-button";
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
  const [leadProperties, activities] = await Promise.all([getLeadProperties(lead.id), getLeadActivities(lead.id)]);

  return (
    <>
      <PageHeader
        title={lead.name}
        description={`${LEAD_SOURCE_LABELS[lead.source]}, cadastrado em ${dateFormat.format(lead.createdAt)}.`}
        actions={
          <>
            <Button asChild variant="outline">
              <a href={whatsappLink(lead.phone)} target="_blank" rel="noopener noreferrer">
                <MessageCircleIcon aria-hidden="true" />
                Chamar no WhatsApp
              </a>
            </Button>
            <ArchiveLeadButton leadId={lead.id} isArchived={isArchived} />
          </>
        }
      />
      {isArchived && (
        <Badge variant="secondary" className="-mt-4 mb-6">
          Arquivado
        </Badge>
      )}

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="space-y-10">
          <section aria-labelledby="lead-status">
            <h2 id="lead-status" className="mb-3 text-xl font-semibold">
              Status do atendimento
            </h2>
            <LeadStatusSelect leadId={lead.id} status={lead.status} />
          </section>

          <section aria-labelledby="lead-activities">
            <h2 id="lead-activities" className="mb-4 text-xl font-semibold">
              Atendimento
            </h2>
            <LeadNoteForm leadId={lead.id} />
            <LeadTimeline items={activities} />
          </section>
        </div>

        <div className="space-y-10">
          <LeadPropertiesCard leadId={lead.id} {...leadProperties} />
          <section aria-labelledby="lead-data">
            <h2 id="lead-data" className="mb-4 text-xl font-semibold">
              Dados de contato
            </h2>
            {/* key: depois de salvar, o formulário remonta com os valores normalizados pelo servidor. */}
            <LeadForm key={lead.updatedAt.toISOString()} lead={{ id: lead.id, name: lead.name, phone: lead.phone, email: lead.email }} />
          </section>
        </div>
      </div>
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

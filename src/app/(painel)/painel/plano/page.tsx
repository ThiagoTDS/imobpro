import { Suspense } from "react";
import type { Metadata } from "next";
import { CheckIcon, MinusIcon, ReceiptIcon } from "lucide-react";
import { PageSkeleton } from "@/components/loading-skeleton";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FEATURE_LABELS, GRACE_DAYS, PLANS, RESOURCE_LABELS, type Feature, type LimitedResource, type PlanCode } from "@/lib/plans";
import { cn } from "@/lib/utils";
import { UsageBar } from "./_components/usage-bar";
import { getPlanOverview } from "./data-access/get-plan-overview";

export const metadata: Metadata = { title: "Plano" };

const date = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "America/Sao_Paulo" });
const shortDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });
const DAY_MS = 86_400_000;

type Overview = Awaited<ReturnType<typeof getPlanOverview>>;

/** Situação da assinatura em palavras, com a data que importa para cada estado. */
function describeSubscription({ code, subscription }: Overview): { badge: string; text: string } {
  const end = subscription?.currentPeriodEnd ?? null;
  if (!subscription || subscription.planCode !== "pro") {
    return { badge: "Ativo", text: "Plano gratuito, sem vencimento." };
  }
  switch (subscription.status) {
    case "pending":
      return { badge: "Pendente", text: "Aguardando a confirmação do pagamento. O plano muda assim que ela chegar." };
    case "active":
      if (code === "free") return { badge: "Vencida", text: "O período pago terminou. Seus limites voltaram aos do plano gratuito." };
      if (!end) return { badge: "Ativa", text: "Assinatura ativa." };
      return subscription.cancelAtPeriodEnd
        ? { badge: "Cancelada", text: `Cancelamento agendado. O plano Profissional vale até ${date.format(end)}.` }
        : { badge: "Ativa", text: `Próximo vencimento em ${date.format(end)}.` };
    case "past_due":
      return code === "pro" && end
        ? {
            badge: "Vencida",
            text: `O pagamento não foi confirmado. Seus limites continuam os do plano Profissional até ${date.format(new Date(end.getTime() + GRACE_DAYS * DAY_MS))}.`,
          }
        : { badge: "Vencida", text: "O pagamento não foi confirmado. Seus limites voltaram aos do plano gratuito." };
    case "canceled":
      return code === "pro" && end
        ? { badge: "Cancelada", text: `Assinatura cancelada. O plano Profissional vale até ${date.format(end)}.` }
        : { badge: "Cancelada", text: "Assinatura cancelada. Você está no plano gratuito." };
  }
}

const limitText = (resource: LimitedResource, limit: number | null) =>
  limit === null ? `${RESOURCE_LABELS[resource].name}: sem limite` : `Até ${limit} ${RESOURCE_LABELS[resource].unit(limit)}`;

function PlanCard({ code, isCurrent }: { code: PlanCode; isCurrent: boolean }) {
  const plan = PLANS[code];
  return (
    <div className={cn("flex flex-col rounded-lg border bg-card p-5", isCurrent && "border-primary ring-1 ring-primary")}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-lg font-semibold">{plan.name}</h3>
        {isCurrent && <Badge>Seu plano</Badge>}
      </div>
      <p className="mt-1 text-sm text-muted-foreground">{plan.description}</p>
      <p className="mt-3 text-sm font-medium">{code === "free" ? "Grátis" : "Preço a definir"}</p>
      <ul className="mt-4 flex flex-col gap-2 text-sm">
        {(Object.keys(plan.limits) as LimitedResource[]).map((resource) => (
          <li key={resource} className="flex items-start gap-2">
            <CheckIcon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            {limitText(resource, plan.limits[resource])}
          </li>
        ))}
        {(Object.keys(plan.features) as Feature[]).map((feature) => (
          <li key={feature} className={cn("flex items-start gap-2", !plan.features[feature] && "text-muted-foreground")}>
            {plan.features[feature] ? (
              <CheckIcon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            ) : (
              <MinusIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              <span className="sr-only">{plan.features[feature] ? "Inclui: " : "Não inclui: "}</span>
              {FEATURE_LABELS[feature]}
            </span>
          </li>
        ))}
        <li className="flex items-start gap-2">
          <CheckIcon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          Vitrine pública e interessados sem limite
        </li>
      </ul>
    </div>
  );
}

function formatAmount(cents: number | null, currency: string | null) {
  if (cents === null) return "—";
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: currency ?? "BRL" });
}

/** Lê a sessão: renderizado dentro de Suspense. */
async function PlanContent() {
  const overview = await getPlanOverview();
  const { code, plan, usage, history } = overview;
  const status = describeSubscription(overview);

  return (
    <div className="flex flex-col gap-10">
      <section aria-labelledby="plano-atual" className="max-w-3xl rounded-lg border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="plano-atual" className="text-xl font-semibold">
            Plano {plan.name}
          </h2>
          <Badge variant={status.badge === "Ativo" || status.badge === "Ativa" ? "secondary" : "outline"}>{status.badge}</Badge>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{status.text}</p>

        <div className="mt-6 flex flex-col gap-5">
          <UsageBar resource="activeProperties" used={usage.activeProperties} limit={plan.limits.activeProperties} />
          <UsageBar resource="contractsPerMonth" used={usage.contractsPerMonth} limit={plan.limits.contractsPerMonth} />
          <p className="text-sm text-muted-foreground">
            {limitText("photosPerProperty", plan.limits.photosPerProperty)}. Imóveis arquivados não contam no limite; a cota de
            contratos renova no dia 1º.
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3 border-t pt-5">
          {code === "free" ? (
            <Button disabled>Assinar o Profissional</Button>
          ) : (
            <Button variant="outline" disabled>
              Cancelar assinatura
            </Button>
          )}
          <p className="text-sm text-muted-foreground">Pagamento online em breve.</p>
        </div>
      </section>

      <section aria-labelledby="comparar-planos">
        <h2 id="comparar-planos" className="mb-4 text-xl font-semibold">
          Comparar planos
        </h2>
        <div className="grid max-w-3xl gap-4 md:grid-cols-2">
          <PlanCard code="free" isCurrent={code === "free"} />
          <PlanCard code="pro" isCurrent={code === "pro"} />
        </div>
        <p className="mt-3 max-w-3xl text-sm text-muted-foreground">
          Ao voltar para o gratuito, nada é apagado nem sai da vitrine: só fica bloqueado criar acima dos limites.
        </p>
      </section>

      <section aria-labelledby="historico-cobrancas" className="max-w-3xl">
        <h2 id="historico-cobrancas" className="mb-4 text-xl font-semibold">
          Pagamentos e vencimentos
        </h2>
        {history.length === 0 ? (
          <p className="flex items-center gap-2 rounded-lg border border-dashed px-6 py-8 text-sm text-muted-foreground">
            <ReceiptIcon className="size-5 shrink-0" aria-hidden="true" />
            Nenhum pagamento registrado.
          </p>
        ) : (
          <ul className="divide-y rounded-lg border bg-card">
            {history.map((event) => (
              <li key={event.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 text-sm">
                <span>
                  <span className="font-medium">{shortDate.format(event.occurredAt)}</span>
                  <span className="text-muted-foreground"> · {event.status ?? event.type}</span>
                </span>
                <span className="tabular-nums">
                  {formatAmount(event.amountCents, event.currency)}
                  {event.periodEnd && <span className="text-muted-foreground"> · até {shortDate.format(event.periodEnd)}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default function PlanoPage() {
  return (
    <>
      <PageHeader title="Plano" description="Seu plano, o uso dos limites e o histórico de pagamentos." />
      <Suspense fallback={<PageSkeleton rows={5} />}>
        <PlanContent />
      </Suspense>
    </>
  );
}

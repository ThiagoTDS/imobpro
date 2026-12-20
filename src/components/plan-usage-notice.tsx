import Link from "next/link";
import { GaugeIcon, TriangleAlertIcon } from "lucide-react";
import { PLANS, RESOURCE_LABELS, type LimitedResource, type PlanCode, type UsageLevel } from "@/lib/plans";

type Props = {
  resource: LimitedResource;
  used: number;
  limit: number | null;
  level: UsageLevel;
  planCode: PlanCode;
  /** O que fazer no limite, além de ver os planos (ex.: "Arquive um imóvel"). */
  hint: string;
};

/**
 * Aviso de uso do plano (Spec 19a) antes de o corretor preencher um formulário que seria recusado.
 * "near": aviso; "reached": bloqueio com as saídas. O servidor confere de novo ao salvar.
 */
export function PlanUsageNotice({ resource, used, limit, level, planCode, hint }: Props) {
  if (limit === null || level === "ok") return null;
  const unit = RESOURCE_LABELS[resource].unit(limit);
  const plansLink = (
    <Link href="/painel/plano" className="font-medium text-primary hover:underline">
      veja os planos
    </Link>
  );

  if (level === "near") {
    return (
      <p className="mb-6 flex max-w-3xl items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
        <GaugeIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>
          Você usou {used} de {limit} {unit} do plano {PLANS[planCode].name}. Quando precisar de mais, {plansLink}.
        </span>
      </p>
    );
  }

  return (
    <div role="alert" className="max-w-3xl rounded-lg border border-amber-500/40 bg-amber-500/10 p-5">
      <p className="flex items-center gap-2 font-semibold">
        <TriangleAlertIcon className="size-5 shrink-0" aria-hidden="true" />
        Limite do plano atingido
      </p>
      <p className="mt-2 text-sm">
        Seu plano {PLANS[planCode].name} permite {limit} {unit}, e você já usa {used}. {hint} ou {plansLink}.
      </p>
    </div>
  );
}

import Link from "next/link";
import { Building2Icon, ChevronRightIcon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { formatBrl } from "@/lib/money";
import { INDICATORS, propertyFiltersHref, type IndicatorKey } from "@/lib/property-filters";
import { getDashboard } from "../data-access/dashboard";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Card({ indicator, label, value, note, srLabel }: { indicator: IndicatorKey; label: string; value: string; note: string; srLabel: string }) {
  return (
    <Link
      href={propertyFiltersHref(INDICATORS[indicator])}
      className="group flex flex-col rounded-lg border bg-card p-5 transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-primary"
    >
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="mt-1 text-2xl font-semibold tabular-nums" aria-hidden="true">
        {value}
      </span>
      <span className="sr-only">{srLabel}</span>
      <span className="mt-2 text-xs text-muted-foreground">{note}</span>
    </Link>
  );
}

/** Lê a sessão: renderizado dentro de Suspense. */
export async function Dashboard() {
  const { totals: t, byOwner } = await getDashboard();

  if (t.total === 0) {
    return (
      <EmptyState
        icon={Building2Icon}
        title="Sua carteira ainda está vazia"
        description="Cadastre os proprietários e depois os imóveis. Os indicadores da carteira aparecem aqui."
        action={
          <Button asChild>
            <Link href="/painel/proprietarios">Cadastrar proprietário</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-10">
      <section aria-labelledby="dash-situation">
        <h2 id="dash-situation" className="mb-3 text-lg font-semibold">
          Situação dos imóveis
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card indicator="total" label="Total de imóveis" value={String(t.total)} note="Não arquivados." srLabel={`Ver ${plural(t.total, "imóvel", "imóveis")}`} />
          <Card
            indicator="available"
            label="Disponíveis"
            value={String(t.available)}
            note="Disponíveis para venda ou aluguel (cada imóvel conta uma vez)."
            srLabel={`Ver ${plural(t.available, "imóvel disponível", "imóveis disponíveis")}`}
          />
          <Card indicator="rented" label="Alugados" value={String(t.rented)} note="Aluguel com status “Alugado”." srLabel={`Ver ${plural(t.rented, "imóvel alugado", "imóveis alugados")}`} />
          <Card indicator="sold" label="Vendidos" value={String(t.sold)} note="Venda com status “Vendido”." srLabel={`Ver ${plural(t.sold, "imóvel vendido", "imóveis vendidos")}`} />
        </div>
      </section>

      <section aria-labelledby="dash-values">
        <h2 id="dash-values" className="mb-3 text-lg font-semibold">
          Valores
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Card
            indicator="patrimonial"
            label="Valor patrimonial cadastrado"
            value={formatBrl(t.patrimonialSum ?? "0")}
            note={`Soma dos valores patrimoniais informados (${t.patrimonialCount} de ${plural(t.total, "imóvel", "imóveis")}). Não é receita.`}
            srLabel={`Ver ${plural(t.patrimonialCount, "imóvel", "imóveis")} com valor patrimonial`}
          />
          <Card
            indicator="salePotential"
            label="Valor potencial de venda"
            value={formatBrl(t.salePotentialSum ?? "0")}
            note={`Soma dos valores de venda de ${plural(t.salePotentialCount, "imóvel disponível", "imóveis disponíveis")} para venda.`}
            srLabel={`Ver ${plural(t.salePotentialCount, "imóvel disponível", "imóveis disponíveis")} para venda`}
          />
          <Card
            indicator="rentPotential"
            label="Valor potencial de aluguel (mensal)"
            value={formatBrl(t.rentPotentialSum ?? "0")}
            note={`Soma dos aluguéis mensais de ${plural(t.rentPotentialCount, "imóvel disponível", "imóveis disponíveis")} para aluguel. Não somado à venda.`}
            srLabel={`Ver ${plural(t.rentPotentialCount, "imóvel disponível", "imóveis disponíveis")} para aluguel`}
          />
        </div>
      </section>

      <section aria-labelledby="dash-owners" className="max-w-2xl">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 id="dash-owners" className="text-lg font-semibold">
            Imóveis por proprietário
          </h2>
          <Link href="/painel/relatorios?tipo=proprietario" className="text-sm text-primary hover:underline">
            Ver todos
          </Link>
        </div>
        <p className="mb-3 text-xs text-muted-foreground">
          Um imóvel com mais de um proprietário conta para cada um, por isso a soma pode passar do total.
        </p>
        {byOwner.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum imóvel com proprietário vinculado.</p>
        ) : (
          <ul className="divide-y rounded-lg border bg-card">
            {byOwner.map((owner) => (
              <li key={owner.id}>
                <Link
                  href={propertyFiltersHref({ ownerId: owner.id })}
                  className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none"
                >
                  <span className="min-w-0 flex-1 truncate">{owner.name}</span>
                  <span className="text-sm text-muted-foreground tabular-nums">{plural(owner.total, "imóvel", "imóveis")}</span>
                  <ChevronRightIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

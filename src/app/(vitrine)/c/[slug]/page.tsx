import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SearchXIcon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageSkeleton } from "@/components/loading-skeleton";
import { Button } from "@/components/ui/button";
import { applyShowcaseFilters, hasShowcaseFilters, parseShowcaseFilters, showcaseLocations } from "@/lib/showcase";
import { PropertyCard } from "./_components/property-card";
import { ShowcaseFiltersForm } from "./_components/showcase-filters";
import { ShowcaseHeader } from "./_components/showcase-header";
import { getShowcase } from "./data-access/get-showcase";

export async function generateMetadata({ params }: PageProps<"/c/[slug]">): Promise<Metadata> {
  const showcase = await getShowcase((await params).slug);
  if (!showcase) return { title: "Vitrine não encontrada" };
  const title = `Imóveis de ${showcase.broker.name}`;
  const cover = showcase.properties.find((property) => property.coverUrl)?.coverUrl;
  return {
    title,
    description: `Imóveis à venda e para alugar divulgados por ${showcase.broker.name}.`,
    openGraph: { title, images: cover ? [cover] : undefined },
  };
}

/** Lê a URL (slug e filtros): renderizado dentro de Suspense. Os dados vêm do cache da vitrine. */
async function Showcase({ params, searchParams }: PageProps<"/c/[slug]">) {
  const { slug } = await params;
  const showcase = await getShowcase(slug);
  if (!showcase) notFound();

  const filters = parseShowcaseFilters(await searchParams);
  const results = applyShowcaseFilters(showcase.properties, filters);
  const { cities, neighborhoods } = showcaseLocations(showcase.properties);
  const hasActiveFilters = hasShowcaseFilters(filters);

  return (
    <>
      <ShowcaseHeader broker={showcase.broker} />
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8">
        <h1 className="mb-1 text-2xl font-semibold sm:text-3xl">Imóveis disponíveis</h1>
        <p className="mb-6 text-muted-foreground">
          {results.length === 1 ? "1 imóvel encontrado" : `${results.length} imóveis encontrados`}
        </p>

        {showcase.properties.length > 0 && (
          <ShowcaseFiltersForm
            slug={slug}
            filters={filters}
            cities={cities}
            neighborhoods={neighborhoods}
            hasActiveFilters={hasActiveFilters}
          />
        )}

        {results.length > 0 ? (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((property, index) => (
              <li key={property.id} className="flex">
                <PropertyCard slug={slug} property={property} priority={index < 3} />
              </li>
            ))}
          </ul>
        ) : showcase.properties.length > 0 ? (
          <EmptyState
            icon={SearchXIcon}
            title="Nenhum imóvel encontrado com esses filtros"
            description="Tente outra finalidade, tipo ou faixa de valor."
            action={
              <Button asChild variant="outline">
                <Link href={`/c/${slug}`}>Limpar filtros</Link>
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={SearchXIcon}
            title="Nenhum imóvel disponível no momento"
            description="Volte em breve ou fale com o corretor pelo WhatsApp."
          />
        )}
      </main>
    </>
  );
}

export default function VitrinePage(props: PageProps<"/c/[slug]">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8">
          <PageSkeleton rows={6} />
        </div>
      }
    >
      <Showcase {...props} />
    </Suspense>
  );
}

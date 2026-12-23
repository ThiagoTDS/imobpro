import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon, MessageCircleIcon } from "lucide-react";
import { PageSkeleton } from "@/components/loading-skeleton";
import { Button } from "@/components/ui/button";
import { formatBrl } from "@/lib/money";
import { FEATURE_LABELS, PROPERTY_TYPE_LABELS } from "@/lib/property-options";
import { whatsappLink } from "@/lib/whatsapp";
import { InterestForm } from "../../_components/interest-form";
import { PhotoGallery } from "../../_components/photo-gallery";
import { PropertyFacts } from "../../_components/property-facts";
import { ShowcaseHeader } from "../../_components/showcase-header";
import { ShowcasePrices } from "../../_components/showcase-prices";
import { getShowcase, getShowcaseProperty } from "../../data-access/get-showcase";

export async function generateMetadata({ params }: PageProps<"/c/[slug]/imoveis/[id]">): Promise<Metadata> {
  const { slug, id } = await params;
  const property = await getShowcaseProperty(slug, id);
  if (!property) return { title: "Imóvel não encontrado" };
  // Só dados públicos: bairro e cidade, nunca o endereço.
  const title = `${property.title} · ${property.neighborhood}, ${property.city}`;
  return {
    title,
    description: `${PROPERTY_TYPE_LABELS[property.type]} em ${property.neighborhood}, ${property.city}/${property.state}.`,
    openGraph: { title, images: property.coverUrl ? [property.coverUrl] : undefined },
  };
}

async function ShowcaseProperty({ params }: { params: PageProps<"/c/[slug]/imoveis/[id]">["params"] }) {
  const { slug, id } = await params;
  const [showcase, property] = await Promise.all([getShowcase(slug), getShowcaseProperty(slug, id)]);
  if (!showcase || !property) notFound();
  const { broker } = showcase;

  const pageUrl = `${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/c/${slug}/imoveis/${property.id}`;
  const whatsappMessage = `Olá! Tenho interesse no imóvel ${property.code} – ${property.title} (${property.neighborhood}, ${property.city}). ${pageUrl}`;

  const details = [
    ["Tipo", PROPERTY_TYPE_LABELS[property.type]],
    ["Código", property.code],
    ["Mobiliado", property.furnished ? "Sim" : "Não"],
    ["Condomínio", property.condoFee ? `${formatBrl(property.condoFee)}/mês` : null],
    ["IPTU", property.iptu ? `${formatBrl(property.iptu)}/ano` : null],
  ].filter(([, value]) => value);

  return (
    <>
      <ShowcaseHeader broker={broker} />
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
        <Link
          href={`/c/${slug}`}
          className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeftIcon className="size-4" aria-hidden="true" />
          Todos os imóveis
        </Link>

        <PhotoGallery title={property.title} photoUrls={property.photoUrls} />

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">
              {PROPERTY_TYPE_LABELS[property.type]} · {property.neighborhood}, {property.city}/{property.state}
            </p>
            <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">{property.title}</h1>
            <div className="mt-4">
              <PropertyFacts property={property} />
            </div>

            <section aria-labelledby="property-details" className="mt-8">
              <h2 id="property-details" className="mb-3 text-lg font-semibold">
                Detalhes
              </h2>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
                {details.map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-sm text-muted-foreground">{label}</dt>
                    <dd className="font-medium">{value}</dd>
                  </div>
                ))}
              </dl>
              {property.features.length > 0 && (
                <ul className="mt-5 flex flex-wrap gap-2" aria-label="Características">
                  {property.features.map((feature) => (
                    <li key={feature} className="rounded-full bg-secondary px-3 py-1 text-sm text-secondary-foreground">
                      {FEATURE_LABELS[feature] ?? feature}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {property.description && (
              <section aria-labelledby="property-description" className="mt-8 max-w-prose">
                <h2 id="property-description" className="mb-2 text-lg font-semibold">
                  Descrição
                </h2>
                {/* Texto puro com quebras de linha preservadas; nunca HTML. */}
                <p className="whitespace-pre-line wrap-anywhere text-muted-foreground">{property.description}</p>
              </section>
            )}
          </div>

          <aside className="flex h-fit flex-col gap-5 rounded-lg border bg-card p-5 lg:sticky lg:top-6">
            <ShowcasePrices salePrice={property.salePrice} rentPrice={property.rentPrice} size="lg" />
            {broker.whatsapp && (
              <Button asChild size="lg" className="w-full">
                <a href={whatsappLink(broker.whatsapp, whatsappMessage)} target="_blank" rel="noopener noreferrer">
                  <MessageCircleIcon aria-hidden="true" />
                  Conversar no WhatsApp
                </a>
              </Button>
            )}
            <section aria-labelledby="interest-title" className="border-t pt-5">
              <h2 id="interest-title" className="mb-3 font-semibold">
                Prefere que o corretor entre em contato?
              </h2>
              <InterestForm slug={slug} propertyId={property.id} brokerName={broker.name} />
            </section>
          </aside>
        </div>
      </main>
    </>
  );
}

export default function VitrineImovelPage({ params }: PageProps<"/c/[slug]/imoveis/[id]">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8">
          <PageSkeleton rows={6} />
        </div>
      }
    >
      <ShowcaseProperty params={params} />
    </Suspense>
  );
}

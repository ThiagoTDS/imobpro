import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { PageSkeleton } from "@/components/loading-skeleton";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { formatBrl } from "@/lib/money";
import { FEATURE_LABELS, PROPERTY_TYPE_LABELS } from "@/lib/property-options";
import { getPortalProperty, getPortalPropertyPhotos } from "../../data-access/portal-properties";

export const metadata: Metadata = { title: "Imóvel" };

const numberFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

/** Lê a sessão e confere o vínculo: renderizado dentro de Suspense. */
async function PortalPropertyDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const property = await getPortalProperty(id);
  const photos = await getPortalPropertyPhotos(property.id);

  const facts = [
    ["Tipo", PROPERTY_TYPE_LABELS[property.type]],
    ["Área", property.areaM2 ? `${numberFormat.format(Number(property.areaM2))} m²` : null],
    ["Quartos", property.bedrooms],
    ["Banheiros", property.bathrooms],
    ["Vagas", property.parkingSpaces],
    ["Mobiliado", property.furnished ? "Sim" : "Não"],
    ["Condomínio", property.condoFee ? `${formatBrl(property.condoFee)}/mês` : null],
    ["IPTU", property.iptu ? `${formatBrl(property.iptu)}/ano` : null],
  ].filter(([, value]) => value !== null && value !== undefined);

  return (
    <>
      <PageHeader
        title={property.title}
        description={`Código ${property.code}. Corretor responsável: ${property.brokerName}.`}
      />

      {photos.length > 0 && (
        <section aria-label="Fotos" className="mb-8">
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {photos.map((photo, index) => (
              <li
                key={photo.id}
                className={`relative aspect-[4/3] overflow-hidden rounded-md bg-muted ${index === 0 ? "col-span-2 sm:row-span-2" : ""}`}
              >
                <Image
                  src={photo.url}
                  alt={`Foto ${index + 1} de ${property.title}`}
                  fill
                  sizes={index === 0 ? "(min-width: 640px) 66vw, 100vw" : "(min-width: 640px) 33vw, 50vw"}
                  className="object-cover"
                  loading={index === 0 ? "eager" : "lazy"}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Venda e aluguel" className="mb-8 grid gap-4 sm:grid-cols-2">
        {property.saleStatus && (
          <div className="rounded-lg border bg-card p-4">
            <p className="text-sm text-muted-foreground">Venda</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{formatBrl(property.salePrice)}</p>
            <div className="mt-2">
              <StatusBadge status={property.saleStatus} />
            </div>
          </div>
        )}
        {property.rentStatus && (
          <div className="rounded-lg border bg-card p-4">
            <p className="text-sm text-muted-foreground">Aluguel</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{formatBrl(property.rentPrice)}/mês</p>
            <div className="mt-2">
              <StatusBadge status={property.rentStatus} />
            </div>
          </div>
        )}
      </section>

      <section aria-labelledby="portal-location" className="mb-8">
        <h2 id="portal-location" className="mb-2 text-lg font-semibold">
          Localização
        </h2>
        <p className="text-muted-foreground">
          {[property.address, property.neighborhood, `${property.city}/${property.state}`].filter(Boolean).join(", ")}
        </p>
      </section>

      <section aria-labelledby="portal-facts" className="mb-8">
        <h2 id="portal-facts" className="mb-3 text-lg font-semibold">
          Características
        </h2>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
          {facts.map(([label, value]) => (
            <div key={label as string}>
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        {property.features.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-2">
            {property.features.map((feature) => (
              <li key={feature} className="rounded-full bg-secondary px-3 py-1 text-sm text-secondary-foreground">
                {FEATURE_LABELS[feature] ?? feature}
              </li>
            ))}
          </ul>
        )}
      </section>

      {property.description && (
        <section aria-labelledby="portal-description" className="max-w-prose">
          <h2 id="portal-description" className="mb-2 text-lg font-semibold">
            Descrição
          </h2>
          <p className="whitespace-pre-line wrap-anywhere text-muted-foreground">{property.description}</p>
        </section>
      )}
    </>
  );
}

export default function PortalImovelPage({ params }: PageProps<"/portal/imoveis/[id]">) {
  return (
    <>
      <Link href="/portal" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon className="size-4" aria-hidden="true" />
        Meus imóveis
      </Link>
      <Suspense fallback={<PageSkeleton rows={4} />}>
        <PortalPropertyDetail params={params} />
      </Suspense>
    </>
  );
}

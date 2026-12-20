import Image from "next/image";
import Link from "next/link";
import { HouseIcon } from "lucide-react";
import { PROPERTY_TYPE_LABELS } from "@/lib/property-options";
import type { PublicProperty } from "@/lib/showcase";
import { PropertyFacts } from "./property-facts";
import { ShowcasePrices } from "./showcase-prices";

export function PropertyCard({ slug, property, priority }: { slug: string; property: PublicProperty; priority?: boolean }) {
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-lg border bg-card transition-shadow hover:shadow-lg">
      <div className="relative aspect-[4/3] bg-muted">
        {property.coverUrl ? (
          <Image
            src={property.coverUrl}
            alt={`Foto de ${property.title}`}
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover"
            loading={priority ? "eager" : "lazy"}
          />
        ) : (
          <div className="flex size-full items-center justify-center text-muted-foreground">
            <HouseIcon className="size-10" aria-hidden="true" />
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <p className="text-xs text-muted-foreground">
            {PROPERTY_TYPE_LABELS[property.type]} · {property.neighborhood}, {property.city}
          </p>
          <h2 className="mt-1 font-heading text-lg leading-snug font-semibold">
            {/* O link cobre o card inteiro (after:inset-0) sem aninhar elementos interativos. */}
            <Link
              href={`/c/${slug}/imoveis/${property.id}`}
              className="after:absolute after:inset-0 focus-visible:outline-none group-has-[:focus-visible]:underline"
            >
              {property.title}
            </Link>
          </h2>
        </div>
        <PropertyFacts property={property} />
        <div className="mt-auto border-t pt-3">
          <ShowcasePrices salePrice={property.salePrice} rentPrice={property.rentPrice} />
        </div>
      </div>
    </article>
  );
}

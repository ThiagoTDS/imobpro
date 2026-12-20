import "server-only";
import { and, asc, desc, eq, inArray, isNull, or } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { brokers, properties, propertyPhotos } from "@/db/schema";
import type { CommercialStatus } from "@/lib/property-options";
import { photoPublicUrl } from "@/lib/property-photos";
import { isValidSlug, type PublicBroker, type PublicProperty, type PublicPropertyDetail } from "@/lib/showcase";
import { showcaseSlugTag, showcaseTag } from "@/lib/showcase-cache";

/*
 * Dados públicos da vitrine (Specs 11 e 12). Sem sessão: qualquer visitante lê.
 * Cada select lista as colunas uma a uma; nada privado (endereço, valor patrimonial,
 * proprietários, telefone/e-mail do corretor) sai daqui.
 */

// shortcut: até 500 imóveis por vitrine, filtrados em memória; paginar no banco se uma carteira passar disso.
const MAX_SHOWCASE_PROPERTIES = 500;

/**
 * Imóvel na vitrine: publicado, não arquivado e "disponível" em alguma modalidade.
 * Mesma regra de isListedFor (src/lib/property-status.ts). Status não nulo só existe quando a finalidade
 * inclui a modalidade (CHECK de 0005), então basta olhar o status.
 */
const listedCondition = and(
  eq(properties.isPublished, true),
  isNull(properties.archivedAt),
  or(eq(properties.saleStatus, "available"), eq(properties.rentStatus, "available")),
);

const publicColumns = {
  id: properties.id,
  code: properties.code,
  title: properties.title,
  type: properties.type,
  neighborhood: properties.neighborhood,
  city: properties.city,
  state: properties.state,
  areaM2: properties.areaM2,
  bedrooms: properties.bedrooms,
  bathrooms: properties.bathrooms,
  parkingSpaces: properties.parkingSpaces,
  salePrice: properties.salePrice,
  rentPrice: properties.rentPrice,
  saleStatus: properties.saleStatus,
  rentStatus: properties.rentStatus,
  createdAt: properties.createdAt,
};

type PublicRow = Omit<PublicProperty, "coverUrl" | "createdAt"> & {
  saleStatus: CommercialStatus | null;
  rentStatus: CommercialStatus | null;
  createdAt: Date;
};

/** Esconde o valor da modalidade que não está disponível (um imóvel alugado não mostra preço de aluguel). */
function toPublic({ saleStatus, rentStatus, salePrice, rentPrice, createdAt, ...rest }: PublicRow, coverUrl: string | null): PublicProperty {
  return {
    ...rest,
    salePrice: saleStatus === "available" ? salePrice : null,
    rentPrice: rentStatus === "available" ? rentPrice : null,
    coverUrl,
    createdAt: createdAt.toISOString(),
  };
}

async function findBroker(slug: string): Promise<(PublicBroker & { id: string }) | null> {
  if (!isValidSlug(slug)) return null;
  const broker = await db.query.brokers.findFirst({
    where: eq(brokers.slug, slug),
    columns: { id: true, fullName: true, whatsapp: true },
  });
  return broker ? { id: broker.id, name: broker.fullName, slug, whatsapp: broker.whatsapp } : null;
}

/** Vitrine do corretor: dados públicos dele e os imóveis elegíveis, com a foto de capa. null = vitrine inexistente. */
export async function getShowcase(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(showcaseSlugTag(slug));

  const broker = await findBroker(slug);
  if (!broker) return null;
  cacheTag(showcaseTag(broker.id));

  const rows = await db
    .select(publicColumns)
    .from(properties)
    .where(and(eq(properties.brokerId, broker.id), listedCondition))
    .orderBy(desc(properties.createdAt))
    .limit(MAX_SHOWCASE_PROPERTIES);

  const covers = rows.length
    ? await db
        .select({ propertyId: propertyPhotos.propertyId, storagePath: propertyPhotos.storagePath })
        .from(propertyPhotos)
        .where(
          and(
            eq(propertyPhotos.brokerId, broker.id),
            eq(propertyPhotos.position, 0),
            inArray(
              propertyPhotos.propertyId,
              rows.map((row) => row.id),
            ),
          ),
        )
    : [];
  const coverByProperty = new Map(covers.map((cover) => [cover.propertyId, photoPublicUrl(cover.storagePath)]));

  const { id: _brokerId, ...publicBroker } = broker;
  return {
    broker: publicBroker,
    properties: rows.map((row) => toPublic(row, coverByProperty.get(row.id) ?? null)),
  };
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Detalhe público de um imóvel da vitrine. null se não é do corretor ou não está elegível (mesma regra da lista). */
export async function getShowcaseProperty(slug: string, id: string): Promise<PublicPropertyDetail | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(showcaseSlugTag(slug));

  const broker = await findBroker(slug);
  if (!broker || !UUID_PATTERN.test(id)) return null;
  cacheTag(showcaseTag(broker.id));

  const [row] = await db
    .select({
      ...publicColumns,
      description: properties.description,
      features: properties.features,
      furnished: properties.furnished,
      condoFee: properties.condoFee,
      iptu: properties.iptu,
    })
    .from(properties)
    .where(and(eq(properties.id, id), eq(properties.brokerId, broker.id), listedCondition));
  if (!row) return null;

  const photos = await db
    .select({ storagePath: propertyPhotos.storagePath })
    .from(propertyPhotos)
    .where(and(eq(propertyPhotos.propertyId, row.id), eq(propertyPhotos.brokerId, broker.id)))
    .orderBy(asc(propertyPhotos.position));
  const photoUrls = photos.map((photo) => photoPublicUrl(photo.storagePath));

  const { description, features, furnished, condoFee, iptu, ...listRow } = row;
  return {
    ...toPublic(listRow, photoUrls[0] ?? null),
    description,
    features,
    furnished,
    condoFee,
    iptu,
    photoUrls,
  };
}

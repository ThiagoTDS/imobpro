import "server-only";
import { randomUUID } from "node:crypto";
import { revalidateTag } from "next/cache";
import { sql } from "drizzle-orm";
import sharp from "sharp";
import { db } from "@/db";
import {
  brokers,
  leadActivities,
  leadProperties,
  leads,
  notificationPreferences,
  notifications,
  owners,
  properties,
  propertyHistory,
  propertyOwners,
  propertyPhotos,
  subscriptions,
} from "@/db/schema";
import { PHOTO_BUCKET } from "@/lib/property-photos";
import { showcaseSlugTag, showcaseTag } from "@/lib/showcase-cache";
import { createAdminClient } from "@/lib/supabase/admin";

/*
 * Modo demonstração (docs/demo.md). Liga quando DEMO_PASSWORD está definido.
 * Duas contas fixas, identificadas pelo app_metadata.demo_role (só a secret key altera, então um
 * visitante que troque e-mail ou senha não "rouba" a conta: resetDemo e o login devolvem os dados).
 * A carteira do corretor demo é esvaziada e recriada todo dia pelo cron (private.reset_demo_broker).
 */

export const DEMO_SLUG = "demonstracao";
const DEMO_USERS = {
  broker: { email: "demo@imobpro.test", fullName: "Ana Corretora (demonstração)" },
  owner: { email: "proprietario.demo@imobpro.test", fullName: "Carlos Proprietário (demonstração)" },
} as const;
export type DemoRole = keyof typeof DEMO_USERS;

export function isDemoEnabled() {
  return (process.env.DEMO_PASSWORD ?? "").length >= 12;
}

export function demoCredentials(role: DemoRole) {
  return { email: DEMO_USERS[role].email, password: process.env.DEMO_PASSWORD ?? "" };
}

/** Cria a conta demo ou devolve e-mail, senha e confirmação ao padrão. Retorna o id. */
export async function ensureDemoUser(role: DemoRole): Promise<string> {
  const admin = createAdminClient().auth.admin;
  const { email, fullName } = DEMO_USERS[role];
  const password = process.env.DEMO_PASSWORD!;
  const rows = await db.execute<{ id: string }>(
    sql`select id from auth.users where raw_app_meta_data ->> 'demo_role' = ${role} limit 1`,
  );
  const existing = rows[0]?.id;

  if (existing) {
    const { error } = await admin.updateUserById(existing, { email, password, email_confirm: true, ban_duration: "none" });
    if (error) throw new Error(`demo ${role}: ${error.message}`);
    return existing;
  }

  const { data, error } = await admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { demo_role: role },
    // signup_as: o trigger handle_new_user cria a linha em brokers só para o corretor.
    user_metadata: role === "broker" ? { signup_as: "broker", full_name: fullName, phone: "11987654321" } : { full_name: fullName },
  });
  if (error) throw new Error(`demo ${role}: ${error.message}`);
  return data.user.id;
}

/** Imagem ilustrativa (não é foto real): fachada desenhada em SVG, convertida para JPEG. */
async function illustration(hue: number, variant: number): Promise<Buffer> {
  const sky = `hsl(${hue} 60% 82%)`;
  const wall = `hsl(${(hue + 30) % 360} 35% ${variant ? 70 : 88}%)`;
  const roof = `hsl(${(hue + 200) % 360} 35% 35%)`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800">
    <rect width="1200" height="800" fill="${sky}"/>
    <circle cx="${variant ? 980 : 220}" cy="150" r="70" fill="hsl(45 95% 70%)"/>
    <rect y="620" width="1200" height="180" fill="hsl(110 35% 52%)"/>
    <rect x="330" y="330" width="540" height="300" fill="${wall}"/>
    <polygon points="290,340 600,150 910,340" fill="${roof}"/>
    <rect x="555" y="470" width="90" height="160" fill="hsl(25 45% 35%)"/>
    <rect x="390" y="400" width="110" height="90" fill="hsl(200 70% 85%)" stroke="#fff" stroke-width="8"/>
    <rect x="700" y="400" width="110" height="90" fill="hsl(200 70% 85%)" stroke="#fff" stroke-width="8"/>
  </svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 80 }).toBuffer();
}

type SeedProperty = {
  title: string;
  type: (typeof properties.$inferInsert)["type"];
  purpose: (typeof properties.$inferInsert)["purpose"];
  salePrice?: string;
  saleStatus?: (typeof properties.$inferInsert)["saleStatus"];
  rentPrice?: string;
  rentStatus?: (typeof properties.$inferInsert)["rentStatus"];
  condoFee?: string;
  neighborhood: string;
  areaM2: string;
  bedrooms: number;
  bathrooms: number;
  parkingSpaces: number;
  features: string[];
  description: string;
  isPublished: boolean;
  owners: number[];
  hue: number;
};

const SEED_OWNERS = [
  { name: "Carlos Proprietário (demonstração)", document: "11144477735", email: "proprietario.demo@imobpro.test", phone: "11991112222", portal: true },
  { name: "Mariana Souza Lima", document: "52998224725", email: "mariana.lima@exemplo.test", phone: "11992223333", portal: false },
  { name: "Construtora Horizonte Ltda", document: "11222333000181", email: "contato@horizonte.exemplo.test", phone: "1133334444", portal: false },
  { name: "Roberto Almeida", document: null, email: null, phone: "11993334444", portal: false },
];

const SEED_PROPERTIES: SeedProperty[] = [
  {
    title: "Apartamento 3 quartos com varanda gourmet", type: "apartment", purpose: "sale",
    salePrice: "890000.00", saleStatus: "available", condoFee: "950.00", neighborhood: "Pinheiros",
    areaM2: "98.00", bedrooms: 3, bathrooms: 2, parkingSpaces: 2, features: ["gourmet_balcony", "elevator", "pool", "gym"],
    description: "Apartamento claro, de frente, a duas quadras do metrô. Varanda gourmet integrada à sala e lazer completo no condomínio.",
    isPublished: true, owners: [0], hue: 200,
  },
  {
    title: "Studio mobiliado perto da Paulista", type: "studio", purpose: "rent",
    rentPrice: "3200.00", rentStatus: "available", condoFee: "620.00", neighborhood: "Bela Vista",
    areaM2: "32.00", bedrooms: 1, bathrooms: 1, parkingSpaces: 0, features: ["air_conditioning", "built_in_closets", "concierge_24h"],
    description: "Studio pronto para morar, com móveis planejados e ar-condicionado. Ideal para quem trabalha na região.",
    isPublished: true, owners: [0, 1], hue: 30,
  },
  {
    title: "Casa em condomínio com quintal", type: "condo_house", purpose: "both",
    salePrice: "1450000.00", saleStatus: "negotiating", rentPrice: "7800.00", rentStatus: "available", condoFee: "1100.00",
    neighborhood: "Granja Viana", areaM2: "240.00", bedrooms: 4, bathrooms: 3, parkingSpaces: 3,
    features: ["gated_community", "garden", "barbecue", "pets_allowed"],
    description: "Casa térrea em condomínio fechado com segurança 24h, quintal gramado e churrasqueira.",
    isPublished: true, owners: [1], hue: 120,
  },
  {
    title: "Cobertura duplex com piscina privativa", type: "penthouse", purpose: "sale",
    salePrice: "2350000.00", saleStatus: "reserved", condoFee: "2100.00", neighborhood: "Vila Mariana",
    areaM2: "210.00", bedrooms: 3, bathrooms: 4, parkingSpaces: 3, features: ["pool", "barbecue", "elevator"],
    description: "Cobertura com terraço, piscina privativa e vista aberta. Reservada para um cliente em análise de crédito.",
    isPublished: true, owners: [2], hue: 260,
  },
  {
    title: "Sala comercial com 2 vagas", type: "commercial_room", purpose: "rent",
    rentPrice: "4500.00", rentStatus: "rented", condoFee: "800.00", neighborhood: "Itaim Bibi",
    areaM2: "55.00", bedrooms: 0, bathrooms: 1, parkingSpaces: 2, features: ["air_conditioning", "elevator", "concierge_24h"],
    description: "Sala pronta, com piso elevado e copa. Locada desde o mês passado.",
    isPublished: false, owners: [2], hue: 330,
  },
  {
    title: "Terreno plano em rua residencial", type: "land", purpose: "sale",
    salePrice: "520000.00", saleStatus: "available", neighborhood: "Butantã",
    areaM2: "360.00", bedrooms: 0, bathrooms: 0, parkingSpaces: 0, features: [],
    description: "Terreno de 12 x 30 m, plano, documentação em dia. Ainda não autorizado para a vitrine.",
    isPublished: false, owners: [3], hue: 70,
  },
];

const SEED_LEADS = [
  { name: "Juliana Martins", phone: "11981234567", email: "juliana@exemplo.test", status: "new", source: "showcase", properties: [0], message: "Olá! Gostaria de agendar uma visita no sábado." },
  { name: "Pedro Henrique Costa", phone: "11982345678", email: null, status: "visit_scheduled", source: "showcase", properties: [2], message: "Tenho interesse na casa para alugar, aceita pet?" },
  { name: "Família Oliveira", phone: "11983456789", email: "oliveira@exemplo.test", status: "negotiating", source: "manual", properties: [3, 0], message: null },
  { name: "Lucas Pereira", phone: "11984567890", email: null, status: "converted", source: "manual", properties: [4], message: null },
  { name: "Beatriz Rocha", phone: "11985678901", email: "bia@exemplo.test", status: "lost", source: "showcase", properties: [1], message: "Achei o valor acima do meu orçamento." },
] as const;

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);

/**
 * Esvazia e recria a carteira de demonstração. Idempotente; roda no cron diário e no script
 * scripts/reset-demo.mjs (via rota). Devolve um resumo para o relatório do cron.
 */
export async function resetDemo() {
  if (!isDemoEnabled()) return "desligado";
  const brokerId = await ensureDemoUser("broker");
  const ownerUserId = await ensureDemoUser("owner");
  const storage = createAdminClient().storage;

  await db.execute(sql`insert into private.demo_accounts (broker_id) values (${brokerId}) on conflict do nothing`);
  const files = await db.execute<{ bucket: string; path: string }>(sql`select * from private.reset_demo_broker(${brokerId})`);
  for (const bucket of ["property-photos", "contracts"]) {
    const paths = files.filter((file) => file.bucket === bucket).map((file) => file.path);
    for (let i = 0; i < paths.length; i += 100) await storage.from(bucket).remove(paths.slice(i, i + 100));
  }
  await db.delete(notificationPreferences).where(sql`${notificationPreferences.userId} in (${brokerId}, ${ownerUserId})`);

  const actorName = DEMO_USERS.broker.fullName;
  const actor = { actorId: brokerId, actorName };
  let photoCount = 0;

  await db
    .update(brokers)
    .set({ fullName: actorName, phone: "11987654321", whatsapp: "5511987654321", slug: DEMO_SLUG, creci: "123456-F" })
    .where(sql`${brokers.id} = ${brokerId}`);
  await db.insert(subscriptions).values({
    brokerId,
    planCode: "pro",
    status: "active",
    provider: "manual",
    currentPeriodStart: daysAgo(1),
    currentPeriodEnd: daysAgo(-365),
  });

  const ownerIds: string[] = [];
  for (const owner of SEED_OWNERS) {
    const [row] = await db
      .insert(owners)
      .values({
        brokerId,
        name: owner.name,
        document: owner.document,
        email: owner.email,
        phone: owner.phone,
        userId: owner.portal ? ownerUserId : null,
      })
      .returning({ id: owners.id });
    ownerIds.push(row.id);
  }

  const propertyIds: string[] = [];
  for (const [index, seed] of SEED_PROPERTIES.entries()) {
    const createdAt = daysAgo(40 - index * 5);
    const [row] = await db
      .insert(properties)
      .values({
        brokerId,
        code: "", // o trigger gera IMV-0001, IMV-0002...
        title: seed.title,
        type: seed.type,
        purpose: seed.purpose,
        salePrice: seed.salePrice ?? null,
        saleStatus: seed.saleStatus ?? null,
        rentPrice: seed.rentPrice ?? null,
        rentStatus: seed.rentStatus ?? null,
        condoFee: seed.condoFee ?? null,
        patrimonialValue: seed.salePrice ? (Number(seed.salePrice) * 0.8).toFixed(2) : null,
        state: "SP",
        city: "São Paulo",
        neighborhood: seed.neighborhood,
        address: `Rua de Demonstração, ${100 + index * 37}`,
        areaM2: seed.areaM2,
        bedrooms: seed.bedrooms,
        bathrooms: seed.bathrooms,
        parkingSpaces: seed.parkingSpaces,
        features: seed.features,
        description: seed.description,
        isPublished: seed.isPublished,
        createdAt,
      })
      .returning({ id: properties.id });
    propertyIds.push(row.id);

    const history: (typeof propertyHistory.$inferInsert)[] = [{ propertyId: row.id, brokerId, event: "created", createdAt, ...actor }];
    for (const ownerIndex of seed.owners) {
      await db.insert(propertyOwners).values({ propertyId: row.id, ownerId: ownerIds[ownerIndex], brokerId });
      history.push({
        propertyId: row.id, brokerId, event: "owner_linked", createdAt,
        newValue: { ownerId: ownerIds[ownerIndex], name: SEED_OWNERS[ownerIndex].name }, ...actor,
      });
    }
    if (seed.isPublished) history.push({ propertyId: row.id, brokerId, event: "published", createdAt, ...actor });
    if (seed.saleStatus && seed.saleStatus !== "available") {
      history.push({
        propertyId: row.id, brokerId, event: "status_changed", field: "sale_status",
        oldValue: "available", newValue: seed.saleStatus, createdAt: daysAgo(3), ...actor,
      });
    }
    if (seed.rentStatus && seed.rentStatus !== "available") {
      history.push({
        propertyId: row.id, brokerId, event: "status_changed", field: "rent_status",
        oldValue: "available", newValue: seed.rentStatus, createdAt: daysAgo(2), ...actor,
      });
    }
    await db.insert(propertyHistory).values(history);

    // Duas imagens por imóvel (a vitrine e a galeria ficam com cara de anúncio).
    for (const variant of [0, 1]) {
      const path = `${brokerId}/${row.id}/${randomUUID()}.jpg`;
      const { error } = await storage
        .from(PHOTO_BUCKET)
        .upload(path, await illustration(seed.hue, variant), { contentType: "image/jpeg", upsert: false });
      if (error) throw new Error(`demo foto: ${error.message}`);
      await db.insert(propertyPhotos).values({ propertyId: row.id, brokerId, storagePath: path, position: variant });
      photoCount++;
    }
  }

  for (const [index, seed] of SEED_LEADS.entries()) {
    const createdAt = daysAgo(12 - index * 2);
    const [lead] = await db
      .insert(leads)
      .values({
        brokerId,
        name: seed.name,
        phone: seed.phone,
        email: seed.email,
        status: seed.status,
        source: seed.source,
        createdAt,
        lastContactAt: createdAt,
      })
      .returning({ id: leads.id });
    const activities: (typeof leadActivities.$inferInsert)[] = [
      { leadId: lead.id, brokerId, kind: "created", body: seed.message, createdAt, actorId: seed.source === "manual" ? brokerId : null, actorName: seed.source === "manual" ? actorName : "Vitrine" },
    ];
    for (const propertyIndex of seed.properties) {
      await db.insert(leadProperties).values({ leadId: lead.id, propertyId: propertyIds[propertyIndex], brokerId });
      activities.push({ leadId: lead.id, brokerId, kind: "property_linked", propertyId: propertyIds[propertyIndex], createdAt, ...actor });
    }
    if (seed.status !== "new") {
      activities.push({ leadId: lead.id, brokerId, kind: "status_changed", oldValue: "new", newValue: seed.status, createdAt: daysAgo(1), ...actor });
      activities.push({ leadId: lead.id, brokerId, kind: "note", body: "Contato por WhatsApp registrado na demonstração.", createdAt: daysAgo(1), ...actor });
    }
    await db.insert(leadActivities).values(activities);

    if (seed.source === "showcase" && seed.status === "new") {
      await db.insert(notifications).values({
        recipientId: brokerId,
        type: "new_lead",
        title: `Novo interessado: ${seed.name} – IMV-000${seed.properties[0] + 1}`,
        link: `/painel/interessados/${lead.id}`,
        createdAt,
      });
    }
  }

  await db.insert(notifications).values({
    recipientId: ownerUserId,
    type: "status_changed",
    title: "IMV-0002: o studio continua disponível para locação",
    link: `/portal/imoveis/${propertyIds[1]}`,
  });

  revalidateTag(showcaseTag(brokerId), { expire: 0 });
  revalidateTag(showcaseSlugTag(DEMO_SLUG), { expire: 0 });

  return { properties: propertyIds.length, photos: photoCount, owners: ownerIds.length, leads: SEED_LEADS.length };
}

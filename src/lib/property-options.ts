/*
 * Listas fixas dos imóveis. Os valores espelham os enums de supabase/0005_properties.sql;
 * os rótulos são o que a interface mostra. Seguro para client e server.
 */

export const PROPERTY_TYPES = [
  ["apartment", "Apartamento"],
  ["house", "Casa"],
  ["condo_house", "Casa em condomínio"],
  ["penthouse", "Cobertura"],
  ["studio", "Kitnet / studio"],
  ["land", "Terreno"],
  ["commercial_room", "Sala comercial"],
  ["store", "Loja"],
  ["warehouse", "Galpão"],
  ["farm", "Chácara / sítio"],
  ["other", "Outro"],
] as const;

export const PURPOSES = [
  ["sale", "Venda"],
  ["rent", "Aluguel"],
  ["both", "Venda e aluguel"],
] as const;

/** Status comerciais. Cada modalidade só oferece os seus (Spec 09): vendido é só venda, alugado é só aluguel. */
export const COMMERCIAL_STATUSES = [
  ["available", "Disponível"],
  ["reserved", "Reservado"],
  ["negotiating", "Em negociação"],
  ["rented", "Alugado"],
  ["sold", "Vendido"],
  ["inactive", "Inativo"],
] as const;

export const SALE_STATUS_VALUES = ["available", "reserved", "negotiating", "sold", "inactive"] as const;
export const RENT_STATUS_VALUES = ["available", "reserved", "negotiating", "rented", "inactive"] as const;

export const FEATURES = [
  ["pool", "Piscina"],
  ["balcony", "Varanda"],
  ["gourmet_balcony", "Varanda gourmet"],
  ["barbecue", "Churrasqueira"],
  ["elevator", "Elevador"],
  ["gym", "Academia"],
  ["party_room", "Salão de festas"],
  ["playground", "Playground"],
  ["concierge_24h", "Portaria 24h"],
  ["gated_community", "Condomínio fechado"],
  ["garden", "Jardim / quintal"],
  ["air_conditioning", "Ar-condicionado"],
  ["built_in_closets", "Armários planejados"],
  ["service_area", "Área de serviço"],
  ["pets_allowed", "Aceita pets"],
] as const;

export const BRAZILIAN_STATES = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA",
  "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
] as const;

const valuesOf = <T extends readonly (readonly [string, string])[]>(list: T) =>
  list.map(([value]) => value) as { [K in keyof T]: T[K][0] };

export const PROPERTY_TYPE_VALUES = valuesOf(PROPERTY_TYPES);
export const PURPOSE_VALUES = valuesOf(PURPOSES);
export const COMMERCIAL_STATUS_VALUES = valuesOf(COMMERCIAL_STATUSES);
export const FEATURE_VALUES = valuesOf(FEATURES);

export type PropertyType = (typeof PROPERTY_TYPE_VALUES)[number];
export type Purpose = (typeof PURPOSE_VALUES)[number];
export type CommercialStatus = (typeof COMMERCIAL_STATUS_VALUES)[number];
export type Feature = (typeof FEATURE_VALUES)[number];

const labelMap = (list: readonly (readonly [string, string])[]) => Object.fromEntries(list) as Record<string, string>;

export const PROPERTY_TYPE_LABELS = labelMap(PROPERTY_TYPES);
export const PURPOSE_LABELS = labelMap(PURPOSES);
export const STATUS_LABELS = labelMap(COMMERCIAL_STATUSES);
export const FEATURE_LABELS = labelMap(FEATURES);

export const includesSale = (purpose: Purpose) => purpose !== "rent";
export const includesRent = (purpose: Purpose) => purpose !== "sale";

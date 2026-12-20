"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch, type Control } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { FormInput, FormSelect, FormTextarea } from "@/components/form-input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import type { Property } from "@/db/schema";
import { applyActionErrors } from "@/lib/form-errors";
import { formatDecimalInput } from "@/lib/money";
import {
  BRAZILIAN_STATES,
  COMMERCIAL_STATUSES,
  FEATURES,
  includesRent,
  includesSale,
  PROPERTY_TYPES,
  PURPOSES,
  RENT_STATUS_VALUES,
  SALE_STATUS_VALUES,
  type Purpose,
} from "@/lib/property-options";
import { createProperty, updateProperty } from "../actions/save-property";
import { propertySchema, type PropertyInput } from "../schema";

const STATE_OPTIONS = BRAZILIAN_STATES.map((uf) => [uf, uf] as const);
// Cada modalidade só oferece os status compatíveis (Spec 09).
const SALE_STATUS_OPTIONS = COMMERCIAL_STATUSES.filter(([value]) => (SALE_STATUS_VALUES as readonly string[]).includes(value));
const RENT_STATUS_OPTIONS = COMMERCIAL_STATUSES.filter(([value]) => (RENT_STATUS_VALUES as readonly string[]).includes(value));

type PropertyFormProps = {
  /** Sem `property`: cadastro. Com `property`: edição. */
  property?: Property;
  /** Prévia do próximo código automático (só no cadastro). */
  nextCode?: string;
};

function toFormValues(property?: Property): PropertyInput {
  const count = (value: number | null | undefined) => (value == null ? "" : String(value));
  return {
    code: property?.code ?? "",
    title: property?.title ?? "",
    type: property?.type ?? ("" as PropertyInput["type"]),
    description: property?.description ?? "",
    purpose: property?.purpose ?? "sale",
    salePrice: formatDecimalInput(property?.salePrice),
    rentPrice: formatDecimalInput(property?.rentPrice),
    condoFee: formatDecimalInput(property?.condoFee),
    iptu: formatDecimalInput(property?.iptu),
    patrimonialValue: formatDecimalInput(property?.patrimonialValue),
    saleStatus: property?.saleStatus === "rented" ? "" : (property?.saleStatus ?? "available"),
    rentStatus: property?.rentStatus === "sold" ? "" : (property?.rentStatus ?? "available"),
    state: (property?.state ?? "") as PropertyInput["state"],
    city: property?.city ?? "",
    neighborhood: property?.neighborhood ?? "",
    address: property?.address ?? "",
    areaM2: formatDecimalInput(property?.areaM2),
    bedrooms: count(property?.bedrooms),
    bathrooms: count(property?.bathrooms),
    parkingSpaces: count(property?.parkingSpaces),
    furnished: property?.furnished ?? false,
    features: (property?.features ?? []) as PropertyInput["features"],
    isPublished: property?.isPublished ?? false,
  };
}

export function PropertyForm({ property, nextCode }: PropertyFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const form = useForm({ resolver: zodResolver(propertySchema), defaultValues: toFormValues(property) });
  const purpose = useWatch({ control: form.control, name: "purpose" }) as Purpose;
  // Spec 09: trocar a finalidade apaga a modalidade removida; avisa antes de salvar.
  const droppedModalities = [
    property?.saleStatus && !includesSale(purpose) ? "venda" : null,
    property?.rentStatus && !includesRent(purpose) ? "aluguel" : null,
  ].filter(Boolean);

  // O handleSubmit valida no cliente; a action recebe os valores como digitados ("890.000,00")
  // e valida de novo no servidor, por isso usamos getValues() e não os valores já transformados.
  function handleSubmit() {
    const values = form.getValues();
    startTransition(async () => {
      if (property) {
        const result = await updateProperty(property.id, values);
        if (!result.success) return applyActionErrors(form, result);
        toast.success(result.message);
        return;
      }
      const result = await createProperty(values);
      if (!result.success || !result.id) return applyActionErrors(form, result);
      toast.success(result.message);
      router.push(`/painel/imoveis/${result.id}`);
    });
  }

  const moneyProps = { inputMode: "decimal" as const, placeholder: "0,00", autoComplete: "off" };

  return (
    <form onSubmit={form.handleSubmit(handleSubmit)} noValidate className="max-w-3xl">
      <FieldGroup className="gap-10">
        <FieldSet>
          <FieldLegend>Identificação</FieldLegend>
          <FieldGroup>
            <FormInput control={form.control} name="title" label="Título" placeholder="Apartamento 3 quartos com varanda" />
            <div className="grid gap-6 sm:grid-cols-2">
              <FormInput
                control={form.control}
                name="code"
                label="Código"
                placeholder={property ? property.code : nextCode}
                autoCapitalize="characters"
                description={
                  property
                    ? "Em branco mantém o código atual."
                    : `Opcional. Em branco, o sistema gera ${nextCode ?? "o próximo código"}.`
                }
              />
              <FormSelect control={form.control} name="type" label="Tipo" options={PROPERTY_TYPES} />
            </div>
          </FieldGroup>
        </FieldSet>

        <FieldSet>
          <FieldLegend>Finalidade e valores</FieldLegend>
          <FieldDescription>Venda e aluguel têm valor e status próprios e nunca são somados.</FieldDescription>
          <FieldGroup>
            <FormSelect control={form.control} name="purpose" label="Finalidade" options={PURPOSES} />
            {droppedModalities.length > 0 && (
              <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                Ao salvar, o valor e o status de {droppedModalities.join(" e de ")} deste imóvel serão apagados.
              </p>
            )}
            {includesSale(purpose) && (
              <div className="grid gap-6 sm:grid-cols-2">
                <FormInput control={form.control} name="salePrice" label="Valor de venda (R$)" {...moneyProps} />
                <FormSelect control={form.control} name="saleStatus" label="Status de venda" options={SALE_STATUS_OPTIONS} />
              </div>
            )}
            {includesRent(purpose) && (
              <div className="grid gap-6 sm:grid-cols-2">
                <FormInput control={form.control} name="rentPrice" label="Aluguel mensal (R$)" {...moneyProps} />
                <FormSelect control={form.control} name="rentStatus" label="Status de aluguel" options={RENT_STATUS_OPTIONS} />
              </div>
            )}
            <div className="grid gap-6 sm:grid-cols-3">
              <FormInput control={form.control} name="condoFee" label="Condomínio mensal (R$)" {...moneyProps} />
              <FormInput control={form.control} name="iptu" label="IPTU anual (R$)" {...moneyProps} />
              <FormInput
                control={form.control}
                name="patrimonialValue"
                label="Valor patrimonial (R$)"
                description="Só para o dashboard. Não é preço anunciado."
                {...moneyProps}
              />
            </div>
          </FieldGroup>
        </FieldSet>

        <FieldSet>
          <FieldLegend>Localização</FieldLegend>
          <FieldGroup>
            <div className="grid gap-6 sm:grid-cols-[8rem_1fr_1fr]">
              <FormSelect control={form.control} name="state" label="Estado" options={STATE_OPTIONS} placeholder="UF" />
              <FormInput control={form.control} name="city" label="Cidade" autoComplete="address-level2" />
              <FormInput control={form.control} name="neighborhood" label="Bairro" autoComplete="address-level3" />
            </div>
            <FormInput
              control={form.control}
              name="address"
              label="Endereço"
              placeholder="Rua, número e complemento"
              autoComplete="street-address"
              description="Fica só no painel. A vitrine mostra apenas bairro e cidade."
            />
          </FieldGroup>
        </FieldSet>

        <FieldSet>
          <FieldLegend>Características</FieldLegend>
          <FieldGroup>
            <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
              <FormInput control={form.control} name="areaM2" label="Área (m²)" inputMode="decimal" />
              <FormInput control={form.control} name="bedrooms" label="Quartos" inputMode="numeric" />
              <FormInput control={form.control} name="bathrooms" label="Banheiros" inputMode="numeric" />
              <FormInput control={form.control} name="parkingSpaces" label="Vagas" inputMode="numeric" />
            </div>
            <CheckboxField control={form.control} name="furnished" label="Mobiliado" />
            <FeatureChecklist control={form.control} />
          </FieldGroup>
        </FieldSet>

        <FieldSet>
          <FieldLegend>Descrição e divulgação</FieldLegend>
          <FieldGroup>
            <FormTextarea
              control={form.control}
              name="description"
              label="Descrição"
              rows={6}
              placeholder="Destaques, estado de conservação, proximidades..."
            />
            <CheckboxField
              control={form.control}
              name="isPublished"
              label="Autorizar divulgação na vitrine"
              description="Aparece na sua vitrine pública só nas modalidades com status “Disponível”. Endereço e valor patrimonial nunca são exibidos."
            />
          </FieldGroup>
        </FieldSet>

        <div className="flex gap-3">
          <Button type="submit" disabled={isPending || (Boolean(property) && !form.formState.isDirty)}>
            {isPending ? "Salvando..." : property ? "Salvar alterações" : "Cadastrar imóvel"}
          </Button>
          {!property && (
            <Button type="button" variant="ghost" onClick={() => router.back()} disabled={isPending}>
              Cancelar
            </Button>
          )}
        </div>
      </FieldGroup>
    </form>
  );
}

function CheckboxField({
  control,
  name,
  label,
  description,
}: {
  control: Control<PropertyInput, any, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  name: "furnished" | "isPublished";
  label: string;
  description?: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Field orientation="horizontal">
          <Checkbox id={field.name} checked={field.value} onCheckedChange={(checked) => field.onChange(checked === true)} />
          <div className="grid gap-1">
            <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
            {description && <FieldDescription>{description}</FieldDescription>}
          </div>
        </Field>
      )}
    />
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function FeatureChecklist({ control }: { control: Control<PropertyInput, any, any> }) {
  return (
    <Controller
      control={control}
      name="features"
      render={({ field, fieldState }) => {
        const selected = new Set(field.value);
        function toggle(value: (typeof FEATURES)[number][0], checked: boolean) {
          const next = new Set(selected);
          if (checked) next.add(value);
          else next.delete(value);
          // Mantém a ordem da lista fixa.
          field.onChange(FEATURES.map(([feature]) => feature).filter((feature) => next.has(feature)));
        }
        return (
          <FieldSet>
            <FieldLegend variant="label">Infraestrutura</FieldLegend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
              {FEATURES.map(([value, label]) => (
                <Field key={value} orientation="horizontal">
                  <Checkbox
                    id={`feature-${value}`}
                    checked={selected.has(value)}
                    onCheckedChange={(checked) => toggle(value, checked === true)}
                  />
                  <FieldLabel htmlFor={`feature-${value}`} className="font-normal">
                    {label}
                  </FieldLabel>
                </Field>
              ))}
            </div>
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </FieldSet>
        );
      }}
    />
  );
}

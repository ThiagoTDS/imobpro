"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch, type FieldPath, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { FormInput, FormSelect, FormTextarea } from "@/components/form-input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FieldGroup, FieldLegend, FieldSet } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  ADJUSTMENT_INDEXES,
  CONTRACT_TYPE_LABELS,
  contractSchema,
  GUARANTEE_LABELS,
  GUARANTEES,
  type ContractType,
  type rentContractSchema,
  type saleContractSchema,
} from "@/lib/contracts";
import { formatPhone } from "@/lib/format";
import { BRAZILIAN_STATES } from "@/lib/property-options";
import { cn } from "@/lib/utils";
import type { z } from "zod";
import { generateContract } from "../actions/generate-contract";

/*
 * Assistente de contrato (Spec 15), etapas 2 a 5. O estado fica no client; o servidor valida tudo de novo.
 * Os valores guardam os dois grupos de condições (venda e locação); o schema só valida e grava o do tipo escolhido.
 */
export type WizardValues = Omit<z.input<typeof saleContractSchema>, "type" | "reviewed"> & {
  type: ContractType;
  rent: z.input<typeof rentContractSchema>["rent"];
  reviewed: boolean;
};

type LeadOption = { id: string; name: string; phone: string | null; email: string | null };

const STEPS = ["Imóvel e proprietários", "Comprador ou locatário", "Condições", "Revisão"] as const;

const stepFields = (type: ContractType, ownerCount: number): FieldPath<WizardValues>[][] => [
  ["property", ...Array.from({ length: ownerCount }, (_, i) => `owners.${i}` as const), "owners"],
  ["counterparty", "leadId"],
  [type === "sale" ? "sale" : "rent", "forum", "signingCity"],
  ["reviewed"],
];

const STATE_OPTIONS = BRAZILIAN_STATES.map((uf) => [uf, uf] as const);

type ContractWizardProps = {
  defaultValues: WizardValues;
  propertyLabel: string;
  leads: LeadOption[];
  broker: { name: string; creci: string | null };
};

export function ContractWizard({ defaultValues, propertyLabel, leads, broker }: ContractWizardProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [step, setStep] = useState(0);
  const form = useForm<WizardValues>({
    // O schema é uma união venda | locação; o formulário guarda os dois grupos (ver WizardValues).
    resolver: zodResolver(contractSchema) as unknown as Resolver<WizardValues>,
    defaultValues,
    mode: "onTouched",
  });
  const { control } = form;
  const type = defaultValues.type;
  const isSale = type === "sale";
  const ownerCount = defaultValues.owners.length;
  const counterpartyRole = isSale ? "Comprador(a)" : "Locatário(a)";
  const values = useWatch({ control }) as WizardValues;

  async function next() {
    if (await form.trigger(stepFields(type, ownerCount)[step])) setStep(step + 1);
  }

  function chooseLead(leadId: string) {
    const lead = leads.find((item) => item.id === leadId);
    form.setValue("leadId", lead?.id ?? "");
    if (!lead) return;
    form.setValue("counterparty.name", lead.name, { shouldDirty: true });
    form.setValue("counterparty.phone", formatPhone(lead.phone), { shouldDirty: true });
    form.setValue("counterparty.email", lead.email ?? "", { shouldDirty: true });
  }

  function onSubmit() {
    startTransition(async () => {
      // getValues: a action valida de novo a partir do texto digitado (o schema transforma valores e documentos).
      const result = await generateContract(form.getValues() as never);
      if (!result.success || !result.id) {
        toast.error(result.message ?? "Não foi possível gerar o contrato.");
        return;
      }
      toast.success(result.message);
      router.push(`/painel/contratos/${result.id}`);
    });
  }

  return (
    <div className="max-w-3xl">
      <ol className="mb-8 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4" aria-label="Etapas">
        {STEPS.map((label, index) => (
          <li
            key={label}
            aria-current={index === step ? "step" : undefined}
            className={cn(
              "rounded-md border px-3 py-2",
              index === step ? "border-primary bg-primary/10 font-medium text-primary" : "text-muted-foreground",
            )}
          >
            {index + 2}. {label}
          </li>
        ))}
      </ol>

      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        {step === 0 && (
          <FieldGroup>
            <p className="text-sm text-muted-foreground">
              Dados vindos do cadastro de {propertyLabel}. Alterar aqui muda só este contrato, não o cadastro.
            </p>
            <FieldSet>
              <FieldLegend>Imóvel</FieldLegend>
              <FormInput control={control} name="property.address" label="Endereço completo" />
              <div className="grid gap-6 sm:grid-cols-[1fr_1fr_6rem]">
                <FormInput control={control} name="property.neighborhood" label="Bairro" />
                <FormInput control={control} name="property.city" label="Cidade" />
                <FormSelect control={control} name="property.state" label="UF" options={STATE_OPTIONS} />
              </div>
              <div className="grid gap-6 sm:grid-cols-2">
                <FormInput control={control} name="property.areaM2" label="Área (m²)" />
                <FormInput control={control} name="property.registry" label="Matrícula" description="Opcional." />
              </div>
            </FieldSet>
            {defaultValues.owners.map((owner, index) => (
              <FieldSet key={index}>
                <FieldLegend>{isSale ? "Vendedor(a)" : "Locador(a)"}: {owner.name}</FieldLegend>
                <PartyFields prefix={`owners.${index}`} control={control} />
              </FieldSet>
            ))}
          </FieldGroup>
        )}

        {step === 1 && (
          <FieldGroup>
            {leads.length > 0 && (
              <div className="space-y-2">
                <label htmlFor="lead-select" className="text-sm font-medium">
                  Partir de um interessado (opcional)
                </label>
                <Select value={values.leadId || "none"} onValueChange={(value) => chooseLead(value === "none" ? "" : value)}>
                  <SelectTrigger id="lead-select" className="w-full sm:w-80">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Nenhum</SelectItem>
                    {leads.map((lead) => (
                      <SelectItem key={lead.id} value={lead.id}>
                        {lead.name} – {formatPhone(lead.phone)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <FieldSet>
              <FieldLegend>{counterpartyRole}</FieldLegend>
              <PartyFields prefix="counterparty" control={control} documentRequired />
              <div className="grid gap-6 sm:grid-cols-2">
                <FormInput control={control} name="counterparty.email" label="E-mail" type="email" />
                <FormInput control={control} name="counterparty.phone" label="Telefone" type="tel" />
              </div>
            </FieldSet>
          </FieldGroup>
        )}

        {step === 2 && (
          <FieldGroup>
            {isSale ? (
              <>
                <div className="grid gap-6 sm:grid-cols-2">
                  <FormInput control={control} name="sale.price" label="Preço total (R$)" inputMode="decimal" />
                  <FormInput control={control} name="sale.downPayment" label="Sinal (R$)" inputMode="decimal" description="Opcional." />
                </div>
                <FormTextarea control={control} name="sale.paymentMethod" label="Forma de pagamento" rows={3} />
                <FormInput control={control} name="sale.deedDeadline" label="Prazo para a escritura" placeholder="60 dias" />
              </>
            ) : (
              <>
                <div className="grid gap-6 sm:grid-cols-3">
                  <FormInput control={control} name="rent.monthlyRent" label="Aluguel mensal (R$)" inputMode="decimal" />
                  <FormInput control={control} name="rent.dueDay" label="Dia de vencimento" inputMode="numeric" />
                  <FormInput control={control} name="rent.startDate" label="Início" type="date" />
                </div>
                <div className="grid gap-6 sm:grid-cols-2">
                  <FormInput control={control} name="rent.termMonths" label="Prazo (meses)" inputMode="numeric" />
                  <FormInput
                    control={control}
                    name="rent.adjustmentIndex"
                    label="Índice de reajuste"
                    list="adjustment-indexes"
                    description="IGP-M, IPCA ou outro."
                  />
                  <datalist id="adjustment-indexes">
                    {ADJUSTMENT_INDEXES.filter(([value]) => value !== "outro").map(([value]) => (
                      <option key={value} value={value} />
                    ))}
                  </datalist>
                </div>
                <div className="grid gap-6 sm:grid-cols-2">
                  <FormSelect control={control} name="rent.guarantee" label="Garantia" options={GUARANTEES} />
                  {values.rent?.guarantee === "deposit" && (
                    <FormInput control={control} name="rent.deposit" label="Valor da caução (R$)" inputMode="decimal" />
                  )}
                </div>
              </>
            )}
            <div className="grid gap-6 sm:grid-cols-2">
              <FormInput control={control} name="forum" label="Comarca do foro" />
              <FormInput control={control} name="signingCity" label="Cidade da assinatura" />
            </div>
            <p className="text-sm text-muted-foreground">
              Corretor(a): {broker.name}, CRECI {broker.creci || "não informado (complete no Perfil)"}.
            </p>
          </FieldGroup>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <ReviewSection title="Imóvel e proprietários" onEdit={() => setStep(0)}>
              <p>
                {values.property.address}, {values.property.neighborhood}, {values.property.city}/{values.property.state}
              </p>
              {values.owners.map((owner, index) => (
                <p key={index}>
                  {isSale ? "Vendedor(a)" : "Locador(a)"}: {owner.name}
                  {owner.document ? `, ${owner.document}` : ", sem CPF/CNPJ"}
                </p>
              ))}
            </ReviewSection>
            <ReviewSection title={counterpartyRole} onEdit={() => setStep(1)}>
              <p>
                {values.counterparty.name}, {values.counterparty.document}
              </p>
            </ReviewSection>
            <ReviewSection title="Condições" onEdit={() => setStep(2)}>
              {isSale ? (
                <>
                  <p>Preço: R$ {values.sale.price}{values.sale.downPayment ? `, sinal R$ ${values.sale.downPayment}` : ""}</p>
                  <p>Pagamento: {values.sale.paymentMethod}</p>
                  <p>Escritura: {values.sale.deedDeadline}</p>
                </>
              ) : (
                <>
                  <p>
                    Aluguel: R$ {values.rent.monthlyRent}, vencimento dia {values.rent.dueDay}, {values.rent.termMonths} meses a partir de{" "}
                    {values.rent.startDate.split("-").reverse().join("/")}
                  </p>
                  <p>
                    Reajuste: {values.rent.adjustmentIndex}. Garantia: {GUARANTEE_LABELS[values.rent.guarantee]}
                    {values.rent.guarantee === "deposit" && values.rent.deposit ? ` de R$ ${values.rent.deposit}` : ""}
                  </p>
                </>
              )}
              <p>
                Foro: {values.forum}. Assinatura em {values.signingCity}.
              </p>
            </ReviewSection>
            <Controller
              control={control}
              name="reviewed"
              render={({ field, fieldState }) => (
                <div className="flex items-start gap-3 rounded-md border p-4">
                  <Checkbox id="reviewed" checked={field.value} onCheckedChange={(checked) => field.onChange(checked === true)} />
                  <label htmlFor="reviewed" className="text-sm">
                    Revisei os dados e sei que o modelo deve ser revisado juridicamente antes do uso.
                    {fieldState.error && <span className="mt-1 block text-destructive">{fieldState.error.message}</span>}
                  </label>
                </div>
              )}
            />
          </div>
        )}

        <div className="mt-8 flex gap-3">
          {step > 0 && (
            <Button type="button" variant="outline" onClick={() => setStep(step - 1)} disabled={isPending}>
              Voltar
            </Button>
          )}
          {step < STEPS.length - 1 ? (
            <Button type="button" onClick={next}>
              Continuar
            </Button>
          ) : (
            <Button type="submit" disabled={isPending || !values.reviewed}>
              {isPending ? "Gerando PDF..." : `Gerar contrato de ${CONTRACT_TYPE_LABELS[type].toLowerCase()}`}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}

type PartyPrefix = "counterparty" | `owners.${number}`;

function PartyFields({
  prefix,
  control,
  documentRequired,
}: {
  prefix: PartyPrefix;
  control: ReturnType<typeof useForm<WizardValues>>["control"];
  documentRequired?: boolean;
}) {
  const name = (field: string) => `${prefix}.${field}` as FieldPath<WizardValues>;
  return (
    <>
      <div className="grid gap-6 sm:grid-cols-2">
        <FormInput control={control} name={name("name")} label="Nome completo" />
        <FormInput
          control={control}
          name={name("document")}
          label="CPF ou CNPJ"
          description={documentRequired ? undefined : "Se ficar vazio, sai uma linha para preencher à mão."}
        />
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <FormInput control={control} name={name("rg")} label="RG" />
        <FormInput control={control} name={name("nationality")} label="Nacionalidade" />
        <FormInput control={control} name={name("maritalStatus")} label="Estado civil" />
        <FormInput control={control} name={name("profession")} label="Profissão" />
      </div>
      <FormInput control={control} name={name("address")} label="Endereço residencial" />
    </>
  );
}

function ReviewSection({ title, onEdit, children }: { title: string; onEdit: () => void; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border p-4">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="font-semibold">{title}</h2>
        <Button type="button" variant="ghost" size="sm" onClick={onEdit}>
          Voltar e editar
        </Button>
      </div>
      <div className="space-y-1 text-sm">{children}</div>
    </section>
  );
}

"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { FormInput, FormTextarea } from "@/components/form-input";
import { Button } from "@/components/ui/button";
import { FieldDescription, FieldGroup, FieldLegend, FieldSet } from "@/components/ui/field";
import { formatDocument, formatPhone } from "@/lib/format";
import { applyActionErrors } from "@/lib/form-errors";
import { createOwner } from "../actions/create-owner";
import { updateOwner } from "../actions/update-owner";
import { ownerSchema, type OwnerInput } from "../schema";

type OwnerFormProps = {
  /** Sem `owner`: cadastro. Com `owner`: edição. */
  owner?: {
    id: string;
    name: string;
    document: string | null;
    email: string | null;
    phone: string | null;
    notes: string | null;
    nationality: string | null;
    maritalStatus: string | null;
    profession: string | null;
    rg: string | null;
    address: string | null;
  };
};

export function OwnerForm({ owner }: OwnerFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const form = useForm({
    resolver: zodResolver(ownerSchema),
    defaultValues: {
      name: owner?.name ?? "",
      document: formatDocument(owner?.document),
      email: owner?.email ?? "",
      phone: formatPhone(owner?.phone),
      notes: owner?.notes ?? "",
      nationality: owner?.nationality ?? "",
      maritalStatus: owner?.maritalStatus ?? "",
      profession: owner?.profession ?? "",
      rg: owner?.rg ?? "",
      address: owner?.address ?? "",
    },
  });

  function handleSubmit(values: OwnerInput) {
    startTransition(async () => {
      if (owner) {
        const result = await updateOwner(owner.id, values);
        if (!result.success) return applyActionErrors(form, result);
        toast.success(result.message);
        return;
      }

      const result = await createOwner(values);
      if (!result.success || !result.id) return applyActionErrors(form, result);
      toast.success(result.message);
      router.push(`/painel/proprietarios/${result.id}`);
    });
  }

  return (
    <form onSubmit={form.handleSubmit(handleSubmit)} noValidate className="max-w-2xl">
      <FieldGroup>
        <FormInput control={form.control} name="name" label="Nome completo ou razão social" autoComplete="off" />
        <div className="grid gap-6 sm:grid-cols-2">
          <FormInput
            control={form.control}
            name="document"
            label="CPF ou CNPJ"
            placeholder="000.000.000-00"
            autoCapitalize="characters"
            description="Opcional. Usado nos contratos."
          />
          <FormInput
            control={form.control}
            name="phone"
            label="Telefone"
            type="tel"
            placeholder="(11) 91234-5678"
            description="Opcional."
          />
        </div>
        <FormInput
          control={form.control}
          name="email"
          label="E-mail"
          type="email"
          description="Opcional. Necessário só se você quiser convidar o proprietário para o portal."
        />
        <FormTextarea
          control={form.control}
          name="notes"
          label="Observações"
          rows={4}
          description="Visível só para você."
        />
        <FieldSet>
          <FieldLegend>Dados para contrato</FieldLegend>
          <FieldDescription>Opcionais. Preenchem a qualificação do proprietário nos contratos gerados.</FieldDescription>
          <div className="grid gap-6 sm:grid-cols-2">
            <FormInput control={form.control} name="nationality" label="Nacionalidade" placeholder="Brasileira" />
            <FormInput control={form.control} name="maritalStatus" label="Estado civil" />
            <FormInput control={form.control} name="profession" label="Profissão" />
            <FormInput control={form.control} name="rg" label="RG" />
          </div>
          <FormInput control={form.control} name="address" label="Endereço residencial" />
        </FieldSet>
        <div className="flex gap-3">
          <Button type="submit" disabled={isPending || (Boolean(owner) && !form.formState.isDirty)}>
            {isPending ? "Salvando..." : owner ? "Salvar alterações" : "Cadastrar proprietário"}
          </Button>
          {!owner && (
            <Button type="button" variant="ghost" onClick={() => router.back()} disabled={isPending}>
              Cancelar
            </Button>
          )}
        </div>
      </FieldGroup>
    </form>
  );
}

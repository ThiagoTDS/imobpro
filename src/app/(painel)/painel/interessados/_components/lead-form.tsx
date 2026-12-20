"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { FormInput, FormTextarea } from "@/components/form-input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldGroup, FieldLegend, FieldSet } from "@/components/ui/field";
import { formatPhone } from "@/lib/format";
import { applyActionErrors } from "@/lib/form-errors";
import { createLead, updateLead } from "../actions/save-lead";
import { newLeadSchema, type NewLeadInput } from "../schema";

type PropertyOption = { id: string; code: string; title: string };

type LeadFormProps =
  | { lead: { id: string; name: string; phone: string | null; email: string | null }; properties?: never }
  | { lead?: never; properties: PropertyOption[] };

/** Sem `lead`: cadastro manual (com observação e imóveis). Com `lead`: edição dos dados de contato. */
export function LeadForm({ lead, properties }: LeadFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const form = useForm<NewLeadInput>({
    resolver: zodResolver(newLeadSchema),
    defaultValues: {
      name: lead?.name ?? "",
      phone: formatPhone(lead?.phone),
      email: lead?.email ?? "",
      note: "",
      propertyIds: [],
    },
  });

  function onSubmit() {
    startTransition(async () => {
      // getValues: a action valida de novo a partir do texto digitado (o schema transforma o telefone).
      const values = form.getValues();
      if (lead) {
        const result = await updateLead(lead.id, values);
        if (!result.success) return applyActionErrors(form, result);
        toast.success(result.message);
        return;
      }
      const result = await createLead(values);
      if (!result.success || !result.id) return applyActionErrors(form, result);
      toast.success(result.message);
      router.push(`/painel/interessados/${result.id}`);
    });
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="max-w-2xl">
      <FieldGroup>
        <FormInput control={form.control} name="name" label="Nome" autoComplete="off" maxLength={120} />
        <div className="grid gap-6 sm:grid-cols-2">
          <FormInput control={form.control} name="phone" label="Telefone com DDD" type="tel" placeholder="(11) 91234-5678" />
          <FormInput control={form.control} name="email" label="E-mail" type="email" description="Opcional." />
        </div>

        {properties && (
          <>
            <FormTextarea
              control={form.control}
              name="note"
              label="Observação inicial"
              rows={3}
              maxLength={2000}
              description="Opcional. Fica na linha do tempo do atendimento."
            />
            <Controller
              control={form.control}
              name="propertyIds"
              render={({ field, fieldState }) => (
                <FieldSet>
                  <FieldLegend variant="label">Imóveis de interesse (opcional)</FieldLegend>
                  {properties.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Nenhum imóvel ativo na sua carteira.</p>
                  ) : (
                    <div className="max-h-60 space-y-2 overflow-y-auto rounded-md border p-3">
                      {properties.map((property) => (
                        <Field key={property.id} orientation="horizontal">
                          <Checkbox
                            id={`property-${property.id}`}
                            checked={field.value.includes(property.id)}
                            onCheckedChange={(checked) =>
                              field.onChange(checked ? [...field.value, property.id] : field.value.filter((id) => id !== property.id))
                            }
                          />
                          <label htmlFor={`property-${property.id}`} className="text-sm">
                            <span className="font-mono">{property.code}</span> – {property.title}
                          </label>
                        </Field>
                      ))}
                    </div>
                  )}
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </FieldSet>
              )}
            />
          </>
        )}

        <div className="flex gap-3">
          <Button type="submit" disabled={isPending || (Boolean(lead) && !form.formState.isDirty)}>
            {isPending ? "Salvando..." : lead ? "Salvar alterações" : "Cadastrar interessado"}
          </Button>
          {!lead && (
            <Button type="button" variant="ghost" onClick={() => router.back()} disabled={isPending}>
              Cancelar
            </Button>
          )}
        </div>
      </FieldGroup>
    </form>
  );
}

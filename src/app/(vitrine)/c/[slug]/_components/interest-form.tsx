"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheckIcon } from "lucide-react";
import { FormInput, FormTextarea } from "@/components/form-input";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { applyActionErrors } from "@/lib/form-errors";
import { submitInterest } from "../actions/submit-interest";
import { interestSchema, type InterestInput } from "../interest-schema";

type InterestFormProps = { slug: string; propertyId: string; brokerName: string };

/** Formulário de interesse (Spec 13): nome e telefone obrigatórios, mensagem opcional. */
export function InterestForm({ slug, propertyId, brokerName }: InterestFormProps) {
  const [isPending, startTransition] = useTransition();
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const form = useForm<InterestInput>({
    resolver: zodResolver(interestSchema),
    defaultValues: { name: "", phone: "", message: "", website: "" },
  });

  function onSubmit() {
    startTransition(async () => {
      // getValues: a action valida de novo a partir do texto digitado (o schema transforma o telefone).
      const result = await submitInterest(slug, propertyId, form.getValues());
      if (result.success) setSentMessage(result.message ?? "Contato enviado.");
      else applyActionErrors(form, result);
    });
  }

  if (sentMessage) {
    return (
      <div role="status" className="flex items-start gap-2 rounded-md bg-secondary p-4 text-sm text-secondary-foreground">
        <CircleCheckIcon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        {sentMessage}
      </div>
    );
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        <FormInput control={form.control} name="name" label="Seu nome" autoComplete="name" maxLength={120} />
        <FormInput control={form.control} name="phone" label="Telefone com DDD" type="tel" autoComplete="tel" placeholder="(11) 91234-5678" />
        <FormTextarea control={form.control} name="message" label="Mensagem (opcional)" rows={3} maxLength={2000} />
        {/* Honeypot: fora da tela, do teclado e dos leitores de tela. */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
          <label htmlFor="website">Não preencha este campo</label>
          <input id="website" tabIndex={-1} autoComplete="off" {...form.register("website")} />
        </div>
        <Button type="submit" disabled={isPending} className="w-full">
          {isPending ? "Enviando..." : "Quero ser contatado"}
        </Button>
        <p className="text-xs text-muted-foreground">
          Seu nome, telefone e mensagem são enviados somente para {brokerName}, para contato sobre este imóvel.
        </p>
      </FieldGroup>
    </form>
  );
}

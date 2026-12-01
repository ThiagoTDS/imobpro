"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheckIcon } from "lucide-react";
import { FormInput } from "@/components/form-input";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { applyActionErrors } from "@/lib/form-errors";
import { signUpSchema, type SignUpInput } from "../../schemas";
import { signUp } from "../actions/sign-up";

export function SignUpForm() {
  const [isPending, startTransition] = useTransition();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm({
    resolver: zodResolver(signUpSchema),
    defaultValues: { fullName: "", email: "", phone: "", password: "", confirmPassword: "" },
  });

  function handleSubmit(values: SignUpInput) {
    startTransition(async () => {
      const result = await signUp(values);
      if (result.success) {
        setSentTo(values.email);
      } else {
        applyActionErrors(form, result);
      }
    });
  }

  if (sentTo) {
    return (
      <div className="text-center" role="status">
        <MailCheckIcon className="mx-auto mb-4 size-10 text-primary" aria-hidden="true" />
        <h2 className="text-xl font-semibold">Confirme seu e-mail</h2>
        <p className="mt-2 text-muted-foreground">
          Enviamos um link de confirmação para <strong className="text-foreground">{sentTo}</strong>. Abra o
          e-mail e clique no link para ativar sua conta.
        </p>
        <Button variant="outline" className="mt-6" asChild>
          <Link href="/entrar">Ir para o login</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={form.handleSubmit(handleSubmit)} noValidate>
      <FieldGroup>
        <FormInput control={form.control} name="fullName" label="Nome completo" autoComplete="name" />
        <FormInput control={form.control} name="email" label="E-mail" type="email" autoComplete="email" />
        <FormInput
          control={form.control}
          name="phone"
          label="Telefone"
          type="tel"
          autoComplete="tel"
          placeholder="(11) 91234-5678"
        />
        <FormInput
          control={form.control}
          name="password"
          label="Senha"
          type="password"
          autoComplete="new-password"
          description="Pelo menos 8 caracteres."
        />
        <FormInput
          control={form.control}
          name="confirmPassword"
          label="Confirme a senha"
          type="password"
          autoComplete="new-password"
        />
        <Button type="submit" disabled={isPending}>
          {isPending ? "Criando conta..." : "Criar conta"}
        </Button>
      </FieldGroup>
    </form>
  );
}

"use client";

import { useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { FormInput } from "@/components/form-input";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { formatPhone } from "@/lib/format";
import { applyActionErrors } from "@/lib/form-errors";
import { slugify } from "@/lib/validators";
import { updateProfile } from "../actions/update-profile";
import type { BrokerProfile } from "../data-access/get-broker-profile";
import { profileSchema, type ProfileInput } from "../schema";

const SITE_HOST = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/^https?:\/\//, "");

export function ProfileForm({ profile }: { profile: BrokerProfile }) {
  const [isPending, startTransition] = useTransition();
  const form = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: profile.fullName,
      phone: formatPhone(profile.phone),
      whatsapp: formatPhone(profile.whatsapp),
      slug: profile.slug,
      creci: profile.creci,
    },
  });
  const slugPreview = slugify(useWatch({ control: form.control, name: "slug" }) ?? "");

  function handleSubmit(values: ProfileInput) {
    startTransition(async () => {
      const result = await updateProfile(values);
      if (result.success) {
        toast.success(result.message);
        // Mostra os valores já normalizados (ex.: slug sem acentos).
        form.reset(values.slug ? { ...values, slug: slugify(values.slug) } : values);
      } else {
        applyActionErrors(form, result);
      }
    });
  }

  return (
    <form onSubmit={form.handleSubmit(handleSubmit)} noValidate className="max-w-xl">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="email">E-mail de acesso</FieldLabel>
          <Input id="email" value={profile.email} disabled readOnly />
        </Field>
        <FormInput control={form.control} name="fullName" label="Nome completo" autoComplete="name" />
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
          name="whatsapp"
          label="WhatsApp"
          type="tel"
          placeholder="(11) 91234-5678"
          description="Número que os visitantes da sua vitrine vão chamar. Pode ser o mesmo do telefone."
        />
        <FormInput
          control={form.control}
          name="slug"
          label="Endereço da vitrine"
          placeholder="joao-silva-imoveis"
          autoCapitalize="none"
          description={
            slugPreview
              ? `Sua vitrine ficará em ${SITE_HOST}/c/${slugPreview}`
              : "Escolha o nome que aparece no link da sua vitrine. Acentos e espaços são ajustados ao salvar."
          }
        />
        <FormInput
          control={form.control}
          name="creci"
          label="CRECI"
          placeholder="12345-F"
          autoCapitalize="characters"
          description="Opcional. Aparece nos contratos gerados."
        />
        <Button type="submit" disabled={isPending} className="w-fit">
          {isPending ? "Salvando..." : "Salvar perfil"}
        </Button>
      </FieldGroup>
    </form>
  );
}

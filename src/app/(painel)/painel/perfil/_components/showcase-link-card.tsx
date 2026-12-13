import Link from "next/link";
import { ExternalLinkIcon, InfoIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Atalho para a vitrine pública e avisos do que falta para ela funcionar (Spec 11). */
export function ShowcaseLinkCard({ slug, whatsapp }: { slug: string; whatsapp: string }) {
  return (
    <div className="mb-8 flex max-w-2xl flex-col gap-3 rounded-lg border bg-card p-4">
      {slug ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm">
            Sua vitrine está no ar em <span className="font-medium break-all">/c/{slug}</span>.
          </p>
          <Button asChild variant="outline" size="sm">
            <Link href={`/c/${slug}`} target="_blank" rel="noopener noreferrer">
              Abrir minha vitrine
              <ExternalLinkIcon aria-hidden="true" />
            </Link>
          </Button>
        </div>
      ) : (
        <p className="flex items-start gap-2 text-sm">
          <InfoIcon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          Defina o endereço da sua vitrine abaixo para divulgar seus imóveis publicados.
        </p>
      )}
      {!whatsapp && (
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <InfoIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Sem WhatsApp cadastrado, os botões de WhatsApp não aparecem na vitrine; o visitante usa só o formulário de
          interesse.
        </p>
      )}
    </div>
  );
}

import Link from "next/link";
import { MessageCircleIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PublicBroker } from "@/lib/showcase";
import { whatsappLink } from "@/lib/whatsapp";

const GENERAL_MESSAGE = "Olá! Vi sua vitrine no ImobiPro e gostaria de mais informações.";

/** Cabeçalho da vitrine: nome do corretor e contato geral pelo WhatsApp (quando cadastrado). */
export function ShowcaseHeader({ broker }: { broker: PublicBroker }) {
  return (
    <header className="border-b bg-card">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
        <Link href={`/c/${broker.slug}`} className="min-w-0">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Corretor de imóveis</p>
          <p className="truncate font-heading text-lg font-semibold sm:text-xl">{broker.name}</p>
        </Link>
        {broker.whatsapp && (
          <Button asChild>
            <a href={whatsappLink(broker.whatsapp, GENERAL_MESSAGE)} target="_blank" rel="noopener noreferrer">
              <MessageCircleIcon aria-hidden="true" />
              <span className="hidden sm:inline">Falar no WhatsApp</span>
              <span className="sm:hidden">WhatsApp</span>
            </a>
          </Button>
        )}
      </div>
    </header>
  );
}

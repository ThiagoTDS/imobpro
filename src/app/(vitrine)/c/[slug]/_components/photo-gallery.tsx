"use client";

import { useState } from "react";
import Image from "next/image";
import { ChevronLeftIcon, ChevronRightIcon, HouseIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

/**
 * Galeria pública (Spec 12): foto principal e miniaturas; ao tocar, abre em tela cheia
 * com anterior/próxima, setas do teclado e contador. Sem biblioteca de carrossel.
 */
export function PhotoGallery({ title, photoUrls }: { title: string; photoUrls: string[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const total = photoUrls.length;

  if (total === 0) {
    return (
      <div className="flex aspect-[16/9] items-center justify-center rounded-lg bg-muted text-muted-foreground">
        <HouseIcon className="size-12" aria-hidden="true" />
      </div>
    );
  }

  const go = (step: number) => setOpenIndex((index) => (index === null ? null : (index + step + total) % total));
  const alt = (index: number) => `Foto ${index + 1} de ${total} do imóvel ${title}`;

  return (
    <>
      <ul className="flex snap-x snap-mandatory gap-2 overflow-x-auto sm:grid sm:grid-cols-4 sm:overflow-visible">
        {photoUrls.slice(0, 5).map((url, index) => (
          <li
            key={url}
            className={
              index === 0
                ? "relative aspect-[4/3] w-[85%] shrink-0 snap-start sm:col-span-2 sm:row-span-2 sm:w-auto"
                : "relative aspect-[4/3] w-[85%] shrink-0 snap-start sm:w-auto"
            }
          >
            <button
              type="button"
              onClick={() => setOpenIndex(index)}
              className="relative block size-full overflow-hidden rounded-md bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              aria-label={`Ampliar ${alt(index).toLowerCase()}`}
            >
              <Image
                src={url}
                alt={alt(index)}
                fill
                sizes={index === 0 ? "(min-width: 640px) 50vw, 85vw" : "(min-width: 640px) 25vw, 85vw"}
                className="object-cover"
                priority={index === 0}
              />
              {index === 4 && total > 5 && (
                <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-lg font-semibold text-white">
                  +{total - 5} fotos
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      {/* No celular a faixa rolável mostra 5 fotos; no desktop o "+N" já avisa que há mais. */}
      {total > 5 && (
        <p className="mt-2 text-sm text-muted-foreground sm:hidden">Toque numa foto para ver todas as {total}.</p>
      )}

      <Dialog open={openIndex !== null} onOpenChange={(open) => !open && setOpenIndex(null)}>
        <DialogContent
          className="max-w-[calc(100%-1rem)] bg-black p-2 text-white sm:max-w-5xl"
          onKeyDown={(event) => {
            if (event.key === "ArrowRight") go(1);
            if (event.key === "ArrowLeft") go(-1);
          }}
        >
          <DialogTitle className="sr-only">Fotos de {title}</DialogTitle>
          <DialogDescription className="sr-only">Use as setas para trocar de foto.</DialogDescription>
          {openIndex !== null && (
            <div className="relative aspect-[4/3] w-full">
              <Image src={photoUrls[openIndex]} alt={alt(openIndex)} fill sizes="100vw" className="object-contain" />
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <Button variant="secondary" size="icon-lg" onClick={() => go(-1)} aria-label="Foto anterior" disabled={total < 2}>
              <ChevronLeftIcon />
            </Button>
            <p className="text-sm tabular-nums" aria-live="polite">
              {openIndex === null ? "" : `${openIndex + 1} de ${total}`}
            </p>
            <Button variant="secondary" size="icon-lg" onClick={() => go(1)} aria-label="Próxima foto" disabled={total < 2}>
              <ChevronRightIcon />
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

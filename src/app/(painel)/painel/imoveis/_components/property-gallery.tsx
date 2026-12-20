"use client";

import { useRef, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeftIcon, ArrowRightIcon, ImageIcon, ImagePlusIcon, StarIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getPhotoProblem, PHOTO_BUCKET, PHOTO_TYPES } from "@/lib/property-photos";
import { createClient } from "@/lib/supabase/client";
import { confirmPhotoUpload, deletePhoto, movePhoto, requestPhotoUpload } from "../actions/property-photos";
import type { PropertyPhoto } from "../data-access/get-property-photos";

/** maxPhotos vem do plano do corretor (Spec 19); o servidor confere de novo a cada envio. */
type PropertyGalleryProps = { propertyId: string; photos: PropertyPhoto[]; maxPhotos: number | null };

/** Envia um arquivo: pede a URL assinada, manda direto ao Storage e confirma. Devolve o erro ou null. */
async function uploadPhoto(propertyId: string, file: File) {
  const problem = getPhotoProblem(file.type, file.size);
  if (problem) return problem;

  const request = await requestPhotoUpload(propertyId, { type: file.type, size: file.size });
  if (!request.success || !request.path || !request.token) return request.message ?? "Não foi possível enviar.";

  const { error } = await createClient()
    .storage.from(PHOTO_BUCKET)
    .uploadToSignedUrl(request.path, request.token, file, { contentType: file.type });
  if (error) return "O envio falhou. Confira a conexão e tente de novo.";

  const confirmation = await confirmPhotoUpload(propertyId, request.path);
  return confirmation.success ? null : (confirmation.message ?? "Não foi possível salvar a foto.");
}

/** Galeria do imóvel (Spec 08): enviar várias fotos, ordenar, escolher o destaque e remover. */
export function PropertyGallery({ propertyId, photos, maxPhotos }: PropertyGalleryProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isPending, startTransition] = useTransition();
  const [progress, setProgress] = useState<string | null>(null);
  const isFull = maxPhotos !== null && photos.length >= maxPhotos;

  function handleFiles(fileList: FileList | null) {
    const files = [...(fileList ?? [])];
    if (inputRef.current) inputRef.current.value = "";
    if (files.length === 0) return;

    startTransition(async () => {
      let sent = 0;
      // Um por vez: mantém a ordem escolhida e respeita o limite a cada envio.
      for (const [index, file] of files.entries()) {
        setProgress(`Enviando ${index + 1} de ${files.length}...`);
        const error = await uploadPhoto(propertyId, file);
        if (error) toast.error(`${file.name}: ${error}`);
        else sent += 1;
      }
      setProgress(null);
      if (sent > 0) toast.success(sent === 1 ? "1 foto enviada." : `${sent} fotos enviadas.`);
    });
  }

  function run(action: () => Promise<{ success: boolean; message?: string }>) {
    startTransition(async () => {
      const result = await action();
      if (!result.success) toast.error(result.message);
      else if (result.message) toast.success(result.message);
    });
  }

  return (
    <div className="rounded-lg border bg-card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ImageIcon className="size-5 text-primary" aria-hidden="true" />
          <h2 className="font-semibold">Fotos</h2>
          <Badge variant="secondary">
            {maxPhotos === null ? photos.length : `${photos.length} de ${maxPhotos}`}
          </Badge>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={Object.keys(PHOTO_TYPES).join(",")}
          multiple
          className="sr-only"
          id="photo-upload"
          onChange={(event) => handleFiles(event.target.files)}
          disabled={isPending || isFull}
        />
        <Button asChild variant="outline" disabled={isPending || isFull}>
          <label htmlFor="photo-upload" aria-disabled={isPending || isFull} className={isPending || isFull ? "pointer-events-none opacity-50" : "cursor-pointer"}>
            <ImagePlusIcon aria-hidden="true" />
            {progress ?? "Adicionar fotos"}
          </label>
        </Button>
      </div>

      <p className="mb-4 text-sm text-muted-foreground">
        JPG, PNG ou WebP, até 10 MB cada. A primeira foto é o destaque, usada como capa na vitrine.
      </p>
      {isFull && (
        <p className="mb-4 text-sm">
          Este imóvel chegou ao limite de fotos do seu plano. Remova uma foto para enviar outra ou{" "}
          <Link href="/painel/plano" className="font-medium text-primary hover:underline">
            veja os planos
          </Link>
          .
        </p>
      )}

      {photos.length === 0 ? (
        <label
          htmlFor="photo-upload"
          className="flex cursor-pointer flex-col items-center rounded-lg border border-dashed px-6 py-10 text-center text-sm text-muted-foreground hover:bg-muted/40"
        >
          <ImagePlusIcon className="mb-2 size-6 text-primary" aria-hidden="true" />
          Nenhuma foto ainda. Clique para escolher uma ou várias.
        </label>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((photo, index) => (
            <li key={photo.id} className="overflow-hidden rounded-md border bg-muted">
              <div className="relative aspect-[4/3]">
                <Image
                  src={photo.url}
                  alt={index === 0 ? "Foto de destaque do imóvel" : `Foto ${index + 1} do imóvel`}
                  fill
                  sizes="(min-width: 1024px) 18rem, (min-width: 640px) 33vw, 50vw"
                  className="object-cover"
                />
                {index === 0 && (
                  <Badge className="absolute top-2 left-2 bg-highlight text-highlight-foreground">
                    <StarIcon aria-hidden="true" />
                    Destaque
                  </Badge>
                )}
              </div>
              <div className="flex items-center justify-between gap-1 bg-card p-1.5">
                <div className="flex">
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={isPending || index === 0}
                    onClick={() => run(() => movePhoto(photo.id, "up"))}
                    aria-label={`Mover foto ${index + 1} para trás`}
                  >
                    <ArrowLeftIcon />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={isPending || index === photos.length - 1}
                    onClick={() => run(() => movePhoto(photo.id, "down"))}
                    aria-label={`Mover foto ${index + 1} para frente`}
                  >
                    <ArrowRightIcon />
                  </Button>
                  {index !== 0 && (
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={isPending}
                      onClick={() => run(() => movePhoto(photo.id, "cover"))}
                      aria-label={`Definir foto ${index + 1} como destaque`}
                    >
                      <StarIcon />
                    </Button>
                  )}
                </div>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="ghost" size="icon" disabled={isPending} aria-label={`Remover foto ${index + 1}`}>
                      <Trash2Icon className="text-destructive" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Remover esta foto?</AlertDialogTitle>
                      <AlertDialogDescription>
                        A foto é apagada do ImobiPro e não pode ser recuperada. Se precisar dela de novo, envie outra vez.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                      <AlertDialogAction onClick={() => run(() => deletePhoto(photo.id))}>Remover foto</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

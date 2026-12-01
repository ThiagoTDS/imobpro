"use client";

import { useEffect } from "react";
import { TriangleAlertIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Corpo compartilhado dos `error.tsx`: explica o que houve e oferece nova tentativa. */
export function ErrorState({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="flex flex-col items-center rounded-lg border px-6 py-14 text-center">
      <div className="mb-4 rounded-full bg-destructive/10 p-3 text-destructive">
        <TriangleAlertIcon className="size-6" aria-hidden="true" />
      </div>
      <h2 className="text-lg font-semibold">Não foi possível carregar esta página</h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        Verifique sua conexão e tente de novo. Se o problema continuar, recarregue o navegador.
      </p>
      <Button className="mt-6" onClick={retry}>
        Tentar de novo
      </Button>
    </div>
  );
}

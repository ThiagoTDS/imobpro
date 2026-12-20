"use client";

import { useTransition } from "react";
import { ArchiveIcon, ArchiveRestoreIcon } from "lucide-react";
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
import { Button } from "@/components/ui/button";
import { setLeadArchived } from "../actions/lead-tracking";

export function ArchiveLeadButton({ leadId, isArchived }: { leadId: string; isArchived: boolean }) {
  const [isPending, startTransition] = useTransition();

  function run() {
    startTransition(async () => {
      const result = await setLeadArchived(leadId, !isArchived);
      if (result.success) toast.success(result.message);
      else toast.error(result.message);
    });
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" disabled={isPending}>
          {isArchived ? <ArchiveRestoreIcon aria-hidden="true" /> : <ArchiveIcon aria-hidden="true" />}
          {isArchived ? "Reativar" : "Arquivar"}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{isArchived ? "Reativar este interessado?" : "Arquivar este interessado?"}</AlertDialogTitle>
          <AlertDialogDescription>
            {isArchived
              ? "Ele volta para a lista principal de interessados."
              : "Ele sai da lista principal, mas continua disponível no filtro “Arquivados”, com todo o histórico."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={run}>{isArchived ? "Reativar" : "Arquivar"}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

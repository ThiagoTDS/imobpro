"use client";

import { useTransition } from "react";
import { ArchiveIcon, ArchiveRestoreIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { setOwnerArchived } from "../actions/set-owner-archived";

/** Arquivar é reversível, então não pede confirmação. */
export function ArchiveOwnerButton({ ownerId, isArchived }: { ownerId: string; isArchived: boolean }) {
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const result = await setOwnerArchived(ownerId, !isArchived);
      if (result.success) toast.success(result.message);
      else toast.error(result.message);
    });
  }

  return (
    <Button variant="outline" onClick={handleClick} disabled={isPending}>
      {isArchived ? <ArchiveRestoreIcon aria-hidden="true" /> : <ArchiveIcon aria-hidden="true" />}
      {isArchived ? "Reativar" : "Arquivar"}
    </Button>
  );
}

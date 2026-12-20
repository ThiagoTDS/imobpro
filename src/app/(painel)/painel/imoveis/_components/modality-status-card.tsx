"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { formatBrl } from "@/lib/money";
import { STATUS_LABELS, type CommercialStatus } from "@/lib/property-options";
import { MODALITY_LABELS, MODALITY_STATUSES, type Modality } from "@/lib/property-status";
import { setModalityStatus } from "../actions/modality-status";

type ModalityState = { modality: Modality; status: CommercialStatus; price: string | null };

/**
 * Status de venda e de aluguel lado a lado, cada um com seus botões (Spec 09).
 * Só aparecem as modalidades da finalidade e só os status compatíveis com cada uma.
 */
export function ModalityStatusCard({ propertyId, modalities }: { propertyId: string; modalities: ModalityState[] }) {
  const [isPending, startTransition] = useTransition();

  function handleChange(modality: Modality, status: CommercialStatus) {
    startTransition(async () => {
      const result = await setModalityStatus(propertyId, modality, status);
      if (result.success) toast.success(result.message);
      else toast.error(result.message);
    });
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {modalities.map(({ modality, status, price }) => (
        <section
          key={modality}
          aria-labelledby={`status-${modality}`}
          className="rounded-lg border bg-card p-5"
        >
          <div className="mb-1 flex items-center justify-between gap-2">
            <h2 id={`status-${modality}`} className="font-semibold">
              {MODALITY_LABELS[modality]}
            </h2>
            <StatusBadge status={status} />
          </div>
          <p className="mb-4 text-sm text-muted-foreground tabular-nums">
            {formatBrl(price)}
            {modality === "rent" && "/mês"}
          </p>
          <div role="group" aria-label={`Status de ${MODALITY_LABELS[modality].toLowerCase()}`} className="flex flex-wrap gap-2">
            {MODALITY_STATUSES[modality].map((option) => (
              <Button
                key={option}
                size="sm"
                variant={option === status ? "default" : "outline"}
                aria-pressed={option === status}
                disabled={isPending || option === status}
                onClick={() => handleChange(modality, option)}
              >
                {STATUS_LABELS[option]}
              </Button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

"use client";

import { useTransition } from "react";
import { MailIcon, ShieldCheckIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { inviteOwner } from "../actions/invite-owner";
import { revokeOwnerInvite } from "../actions/revoke-owner-invite";
import type { InviteStatus } from "../invite-status";

type OwnerAccessCardProps = {
  ownerId: string;
  status: InviteStatus;
  hasEmail: boolean;
  isArchived: boolean;
  /** Portal faz parte do plano pago (D12); acesso já ativo continua valendo. */
  canInvite: boolean;
};

const dateFormat = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Acesso do proprietário ao portal (Spec 05): convidar, reenviar e cancelar convite. */
export function OwnerAccessCard({ ownerId, status, hasEmail, isArchived, canInvite }: OwnerAccessCardProps) {
  const [isPending, startTransition] = useTransition();

  function run(action: () => Promise<{ success: boolean; message?: string }>) {
    startTransition(async () => {
      const result = await action();
      if (result.success) toast.success(result.message);
      else toast.error(result.message);
    });
  }

  const badge = {
    active: <Badge>Acesso ativo</Badge>,
    pending: <Badge variant="secondary">Convite pendente</Badge>,
    expired: <Badge variant="outline">Convite expirado</Badge>,
    none: <Badge variant="outline">Sem acesso</Badge>,
  }[status.kind];

  const description = {
    active: "O proprietário entra com o próprio e-mail e senha e consulta, sem editar, os imóveis vinculados a ele.",
    pending:
      status.kind === "pending"
        ? `Enviado para ${status.email}. O link vale até ${dateFormat.format(status.expiresAt)}.`
        : "",
    expired: status.kind === "expired" ? `O convite enviado para ${status.email} expirou. Envie um novo.` : "",
    none: "Convide o proprietário para acompanhar os imóveis dele num portal só de consulta. O convite é opcional.",
  }[status.kind];

  const blockReason = !canInvite
    ? "Convidar proprietários para o portal faz parte do plano Profissional. Veja em Plano."
    : isArchived
    ? "Reative o proprietário para enviar convites."
    : !hasEmail
      ? "Cadastre o e-mail do proprietário para enviar o convite."
      : null;

  return (
    <div className="rounded-lg border bg-card p-5">
      <div className="mb-2 flex items-center gap-2">
        <ShieldCheckIcon className="size-5 text-primary" aria-hidden="true" />
        <h2 className="font-semibold">Portal do proprietário</h2>
        {badge}
      </div>
      <p className="text-sm text-muted-foreground">{description}</p>

      {status.kind !== "active" && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button
            onClick={() => run(() => inviteOwner(ownerId))}
            disabled={isPending || blockReason !== null}
            variant={status.kind === "pending" ? "outline" : "default"}
          >
            <MailIcon aria-hidden="true" />
            {status.kind === "none" ? "Enviar convite" : "Reenviar convite"}
          </Button>
          {status.kind === "pending" && (
            <Button variant="ghost" onClick={() => run(() => revokeOwnerInvite(ownerId))} disabled={isPending}>
              <XIcon aria-hidden="true" />
              Cancelar convite
            </Button>
          )}
          {blockReason && <p className="text-sm text-muted-foreground">{blockReason}</p>}
        </div>
      )}
    </div>
  );
}

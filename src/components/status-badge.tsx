import { Badge } from "@/components/ui/badge";
import { STATUS_LABELS, type CommercialStatus } from "@/lib/property-options";

/** Disponível em destaque; vendido/alugado/inativo discretos. */
export function StatusBadge({ status }: { status: CommercialStatus }) {
  const variant = status === "available" ? "default" : status === "reserved" || status === "negotiating" ? "secondary" : "outline";
  return <Badge variant={variant}>{STATUS_LABELS[status]}</Badge>;
}

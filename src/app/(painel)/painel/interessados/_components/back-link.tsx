import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";

export function BackToLeads() {
  return (
    <Link href="/painel/interessados" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeftIcon className="size-4" aria-hidden="true" />
      Interessados
    </Link>
  );
}

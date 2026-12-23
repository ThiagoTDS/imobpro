import Link from "next/link";
import type { DeletionBlocker } from "@/lib/deletion-rules";

/**
 * "Zona de exclusão" no fim do detalhe de um registro arquivado (Spec 20). Com impedimentos,
 * explica cada um com o link para resolver; sem eles, mostra as ações (children).
 */
export function DeletionZone({
  blockers,
  description,
  children,
}: {
  blockers: DeletionBlocker[];
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby="zona-exclusao" className="mt-12 max-w-3xl rounded-lg border border-destructive/40 p-5">
      <h2 id="zona-exclusao" className="text-lg font-semibold">
        Zona de exclusão
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      {blockers.length > 0 && (
        <div className="mt-4">
          <p className="text-sm font-medium">Não dá para excluir definitivamente porque:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {blockers.map((blocker) => (
              <li key={blocker.href ?? blocker.reason}>
                {blocker.reason}{" "}
                {blocker.href && (
                  <Link href={blocker.href} className="font-medium text-primary hover:underline">
                    Ver
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {/* Ações liberadas mesmo com impedimento (ex.: anonimizar) vêm junto nos children. */}
      <div className="mt-4 flex flex-wrap gap-3">{children}</div>
    </section>
  );
}

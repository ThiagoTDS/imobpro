import { formatBrl } from "@/lib/money";
import { cn } from "@/lib/utils";

/** Valores da vitrine: venda e aluguel sempre separados e rotulados, nunca somados. */
export function ShowcasePrices({
  salePrice,
  rentPrice,
  size = "sm",
}: {
  salePrice: string | null;
  rentPrice: string | null;
  size?: "sm" | "lg";
}) {
  return (
    <dl className={cn("grid gap-2", salePrice && rentPrice && "grid-cols-2")}>
      {salePrice && (
        <div>
          <dt className="text-xs text-muted-foreground">Venda</dt>
          <dd className={cn("font-semibold tabular-nums", size === "lg" ? "text-2xl" : "text-base")}>
            {formatBrl(salePrice)}
          </dd>
        </div>
      )}
      {rentPrice && (
        <div>
          <dt className="text-xs text-muted-foreground">Aluguel</dt>
          <dd className={cn("font-semibold tabular-nums", size === "lg" ? "text-2xl" : "text-base")}>
            {formatBrl(rentPrice)}
            <span className="text-sm font-normal text-muted-foreground">/mês</span>
          </dd>
        </div>
      )}
    </dl>
  );
}

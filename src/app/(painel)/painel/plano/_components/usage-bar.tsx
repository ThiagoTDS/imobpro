import { getUsageLevel, RESOURCE_LABELS, type LimitedResource } from "@/lib/plans";
import { cn } from "@/lib/utils";

/** Barra de uso acessível: o texto diz o número e o estado, a cor só reforça. */
export function UsageBar({ resource, used, limit }: { resource: LimitedResource; used: number; limit: number | null }) {
  const { name, unit } = RESOURCE_LABELS[resource];
  const level = getUsageLevel(used, limit);
  const percent = limit === null ? 0 : Math.min(100, Math.round((used / limit) * 100));
  const id = `uso-${resource}`;

  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-sm">
        <span id={id} className="font-medium">
          {name}
        </span>
        <span className="tabular-nums text-muted-foreground">
          {limit === null ? `${used} · sem limite` : `${used} de ${limit} ${unit(limit)}`}
          {level === "reached" && <strong className="ml-1.5 text-foreground">· Limite atingido</strong>}
          {level === "near" && <span className="ml-1.5 text-foreground">· Perto do limite</span>}
        </span>
      </div>
      {limit !== null && (
        <div
          role="progressbar"
          aria-labelledby={id}
          aria-valuemin={0}
          aria-valuemax={limit}
          aria-valuenow={Math.min(used, limit)}
          aria-valuetext={`${used} de ${limit}`}
          className="h-2 overflow-hidden rounded-full bg-muted"
        >
          <div
            className={cn(
              "h-full rounded-full transition-all",
              level === "ok" && "bg-primary",
              level === "near" && "bg-amber-500",
              level === "reached" && "bg-destructive",
            )}
            style={{ width: `${percent}%` }}
          />
        </div>
      )}
    </div>
  );
}

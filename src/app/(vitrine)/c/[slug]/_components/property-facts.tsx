import { BathIcon, BedDoubleIcon, CarIcon, RulerIcon } from "lucide-react";
import type { PublicProperty } from "@/lib/showcase";

const areaFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

/** Quartos, banheiros, vagas e área, só os que foram informados. */
export function PropertyFacts({ property }: { property: PublicProperty }) {
  const facts = [
    { icon: BedDoubleIcon, value: property.bedrooms, label: (n: number) => (n === 1 ? "quarto" : "quartos") },
    { icon: BathIcon, value: property.bathrooms, label: (n: number) => (n === 1 ? "banheiro" : "banheiros") },
    { icon: CarIcon, value: property.parkingSpaces, label: (n: number) => (n === 1 ? "vaga" : "vagas") },
  ].filter((fact) => fact.value !== null && fact.value > 0);

  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
      {facts.map(({ icon: Icon, value, label }) => (
        <li key={label(2)} className="inline-flex items-center gap-1.5">
          <Icon className="size-4" aria-hidden="true" />
          {value} {label(value!)}
        </li>
      ))}
      {property.areaM2 && (
        <li className="inline-flex items-center gap-1.5">
          <RulerIcon className="size-4" aria-hidden="true" />
          {areaFormat.format(Number(property.areaM2))} m²
        </li>
      )}
    </ul>
  );
}

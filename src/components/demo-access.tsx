import { demoSignIn } from "@/app/(auth)/actions/demo-sign-in";
import { Button } from "@/components/ui/button";
import { isDemoEnabled } from "@/lib/demo";
import { cn } from "@/lib/utils";

/** Botões de entrada na demonstração. Não renderiza nada fora do modo demo (sem DEMO_PASSWORD). */
export function DemoAccess({ className }: { className?: string }) {
  if (!isDemoEnabled()) return null;
  return (
    <div className={cn("rounded-lg border border-dashed p-4", className)}>
      <p className="text-sm font-medium">Demonstração</p>
      <p className="mt-1 mb-3 text-sm text-muted-foreground">
        Entre numa conta de exemplo, sem cadastro. Os dados voltam ao padrão todo dia.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <form action={demoSignIn.bind(null, "broker")}>
          <Button type="submit" className="w-full sm:w-auto">
            Ver como corretor
          </Button>
        </form>
        <form action={demoSignIn.bind(null, "owner")}>
          <Button type="submit" variant="outline" className="w-full sm:w-auto">
            Ver como proprietário
          </Button>
        </form>
      </div>
    </div>
  );
}

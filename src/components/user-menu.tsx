import { LogOutIcon } from "lucide-react";
import { signOut } from "@/app/(auth)/actions/sign-out";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAuth } from "@/lib/session";
import { cn } from "@/lib/utils";

/**
 * Nome do usuário + botão Sair. Lê a sessão, então precisa ficar dentro de `<Suspense>`
 * (use `UserMenuSkeleton` como fallback). Herda a cor do texto do container.
 */
export async function UserMenu({ className }: { className?: string }) {
  const user = await requireAuth();
  const name = (user.user_metadata.full_name as string | undefined) ?? user.email;

  return (
    <div className={cn("flex items-center justify-between gap-3", className)}>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{name}</p>
        <p className="truncate text-xs opacity-70">{user.email}</p>
      </div>
      <form action={signOut}>
        <button
          type="submit"
          className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm opacity-80 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-current"
        >
          <LogOutIcon className="size-4" aria-hidden="true" />
          Sair
        </button>
      </form>
    </div>
  );
}

export function UserMenuSkeleton({ className }: { className?: string }) {
  return <Skeleton className={cn("h-10 w-full opacity-30", className)} />;
}

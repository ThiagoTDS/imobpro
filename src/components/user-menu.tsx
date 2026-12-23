import { LogOutIcon } from "lucide-react";
import { signOut } from "@/app/(auth)/actions/sign-out";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAuth, requireBroker } from "@/lib/session";
import { cn } from "@/lib/utils";

type UserMenuProps = { name: string; email: string; className?: string };

/** Nome do usuário + botão Sair. Herda a cor do texto do container. */
function UserMenu({ name, email, className }: UserMenuProps) {
  return (
    <div className={cn("flex min-w-0 items-center justify-between gap-3", className)}>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{name}</p>
        <p className="truncate text-xs opacity-70">{email}</p>
      </div>
      <form action={signOut} className="shrink-0">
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

/*
 * As duas versões abaixo leem a sessão: renderize dentro de `<Suspense fallback={<UserMenuSkeleton />}>`.
 */

/** Painel: exige corretor e mostra o nome do perfil (atualiza junto com a tela de Perfil). */
export async function BrokerUserMenu({ className }: { className?: string }) {
  const { broker, email } = await requireBroker();
  return <UserMenu name={broker.fullName} email={email} className={className} />;
}

/** Portal: qualquer usuário autenticado. */
export async function AuthUserMenu({ className }: { className?: string }) {
  const user = await requireAuth();
  const email = user.email ?? "";
  const name = (user.user_metadata.full_name as string | undefined) ?? email;
  return <UserMenu name={name} email={email} className={className} />;
}

export function UserMenuSkeleton({ className }: { className?: string }) {
  return <Skeleton className={cn("h-10 w-full opacity-30", className)} />;
}

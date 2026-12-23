"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3Icon, Building2Icon, FileTextIcon, GemIcon, HouseIcon, MenuIcon, UserRoundIcon, UserRoundSearchIcon, UsersIcon } from "lucide-react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/painel", label: "Início", icon: HouseIcon },
  { href: "/painel/imoveis", label: "Imóveis", icon: Building2Icon },
  { href: "/painel/proprietarios", label: "Proprietários", icon: UsersIcon },
  { href: "/painel/interessados", label: "Interessados", icon: UserRoundSearchIcon },
  { href: "/painel/contratos", label: "Contratos", icon: FileTextIcon },
  { href: "/painel/relatorios", label: "Relatórios", icon: BarChart3Icon },
  { href: "/painel/perfil", label: "Perfil", icon: UserRoundIcon },
  { href: "/painel/plano", label: "Plano", icon: GemIcon },
];

/** Item ativo depende da URL: fica atrás de Suspense; o fallback é o mesmo menu sem destaque. */
function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Suspense fallback={<NavList pathname={null} onNavigate={onNavigate} />}>
      <ActiveNavList onNavigate={onNavigate} />
    </Suspense>
  );
}

function ActiveNavList({ onNavigate }: { onNavigate?: () => void }) {
  return <NavList pathname={usePathname()} onNavigate={onNavigate} />;
}

function NavList({ pathname, onNavigate }: { pathname: string | null; onNavigate?: () => void }) {
  return (
    <nav aria-label="Navegação do painel" className="flex flex-col gap-1">
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
        const isActive = href === "/painel" ? pathname === href : Boolean(pathname?.startsWith(href));
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
              "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              "focus-visible:outline-2 focus-visible:outline-sidebar-ring",
              isActive && "bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary hover:text-sidebar-primary-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/** `footer` recebe o menu do usuário (Server Component), renderizado no layout. */
export function SidebarNav({ footer, actions }: { footer: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col gap-8 bg-sidebar px-4 py-6 text-sidebar-foreground lg:flex">
      <div className="flex items-center justify-between gap-2">
        <Logo href="/painel" className="px-3 text-white" />
        {actions}
      </div>
      <NavLinks />
      <div className="mt-auto border-t border-sidebar-border px-3 pt-4">{footer}</div>
    </aside>
  );
}

export function MobileNav({ footer }: { footer: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Abrir menu">
          <MenuIcon className="size-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 border-sidebar-border bg-sidebar px-4 py-6 text-sidebar-foreground">
        <SheetTitle className="sr-only">Menu</SheetTitle>
        <Logo href="/painel" className="mb-6 px-3 text-white" />
        <NavLinks onNavigate={() => setIsOpen(false)} />
        <div className="mt-auto border-t border-sidebar-border px-3 pt-4">{footer}</div>
      </SheetContent>
    </Sheet>
  );
}

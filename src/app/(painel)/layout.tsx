import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { BrokerUserMenu, UserMenuSkeleton } from "@/components/user-menu";
import { MobileNav, SidebarNav } from "./_components/painel-nav";

export default function PainelLayout({ children }: { children: React.ReactNode }) {
  // O menu lê a sessão e exige corretor (proprietário vai para o portal).
  // Fica atrás de Suspense para o resto do layout ir no shell estático.
  const userMenu = (
    <Suspense fallback={<UserMenuSkeleton />}>
      <BrokerUserMenu />
    </Suspense>
  );

  return (
    <div className="flex min-h-full flex-1">
      <SidebarNav footer={userMenu} />
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b bg-background/95 px-4 backdrop-blur lg:hidden">
          <Logo href="/painel" className="text-primary" />
          <MobileNav footer={userMenu} />
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-8">{children}</main>
      </div>
    </div>
  );
}

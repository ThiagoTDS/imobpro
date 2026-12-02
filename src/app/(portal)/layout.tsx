import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { AuthUserMenu, UserMenuSkeleton } from "@/components/user-menu";

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-b bg-card">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-4 px-4 sm:px-8">
          <Logo href="/portal" className="shrink-0 text-primary" />
          <Suspense fallback={<UserMenuSkeleton className="max-w-56" />}>
            <AuthUserMenu className="max-w-64" />
          </Suspense>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-8">{children}</main>
    </div>
  );
}

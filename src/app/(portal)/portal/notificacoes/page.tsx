import { Suspense } from "react";
import type { Metadata } from "next";
import { PageSkeleton } from "@/components/loading-skeleton";
import { NotificationsContent } from "@/components/notifications-content";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Notificações" };

export default function PortalNotificacoesPage({ searchParams }: PageProps<"/portal/notificacoes">) {
  return (
    <>
      <PageHeader title="Notificações" description="Atualizações que o seu corretor fez nos seus imóveis." />
      <Suspense fallback={<PageSkeleton rows={4} />}>
        <NotificationsContent searchParams={searchParams} audience="owner" basePath="/portal/notificacoes" />
      </Suspense>
    </>
  );
}

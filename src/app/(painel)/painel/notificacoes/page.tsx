import { Suspense } from "react";
import type { Metadata } from "next";
import { PageSkeleton } from "@/components/loading-skeleton";
import { NotificationsContent } from "@/components/notifications-content";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Notificações" };

export default function NotificacoesPage({ searchParams }: PageProps<"/painel/notificacoes">) {
  return (
    <>
      <PageHeader title="Notificações" description="Novos interessados, convites aceitos, contratos e avisos da sua conta." />
      <Suspense fallback={<PageSkeleton rows={5} />}>
        <NotificationsContent searchParams={searchParams} audience="broker" basePath="/painel/notificacoes" />
      </Suspense>
    </>
  );
}

import { connection } from "next/server";
import { EmailPreferences } from "@/components/email-preferences";
import { NotificationList } from "@/components/notification-list";
import { getEmailPreferences, listNotifications } from "@/lib/notifications";
import type { Audience } from "@/lib/notification-types";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Lista e preferências do usuário logado (painel ou portal). Lê a sessão e a URL: renderize dentro de Suspense. */
export async function NotificationsContent({
  searchParams,
  audience,
  basePath,
}: {
  searchParams: SearchParams;
  audience: Audience;
  basePath: string;
}) {
  const params = await searchParams;
  const unreadOnly = params.filtro === "nao-lidas";
  const before = typeof params.antes === "string" ? params.antes : undefined;

  const [{ items, hasMore }, preferences] = await Promise.all([
    listNotifications({ audience, unreadOnly, before }),
    getEmailPreferences(audience),
  ]);
  await connection();
  const now = Date.now();

  return (
    <div className="flex flex-col gap-10">
      <NotificationList
        audience={audience}
        basePath={basePath}
        unreadOnly={unreadOnly}
        isFirstPage={!before}
        nextCursor={hasMore ? items[items.length - 1].createdAt.toISOString() : null}
        now={now}
        items={items.map((item) => ({ ...item, isRead: item.readAt !== null, createdAt: item.createdAt.toISOString() }))}
      />
      <EmailPreferences preferences={preferences} />
    </div>
  );
}

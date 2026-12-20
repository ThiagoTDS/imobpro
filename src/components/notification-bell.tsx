import { getNotifications } from "@/lib/notifications";
import type { Audience } from "@/lib/notification-types";
import { NotificationMenu } from "./notification-menu";

/** Lê a sessão: renderize dentro de Suspense. */
export async function NotificationBell({
  audience,
  allHref,
  className,
}: {
  audience: Audience;
  allHref: string;
  className?: string;
}) {
  const { items, unread } = await getNotifications(audience);
  return (
    <NotificationMenu
      className={className}
      allHref={allHref}
      audience={audience}
      unread={unread}
      items={items.map((item) => ({ ...item, isRead: item.readAt !== null, createdAt: item.createdAt.toISOString() }))}
    />
  );
}

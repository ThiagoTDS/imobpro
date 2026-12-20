import { getNotifications } from "../data-access/notifications";
import { NotificationMenu } from "./notification-menu";

/** Lê a sessão: renderize dentro de Suspense. */
export async function NotificationBell({ className }: { className?: string }) {
  const { items, unread } = await getNotifications();
  return (
    <NotificationMenu
      className={className}
      unread={unread}
      items={items.map((item) => ({ ...item, isRead: item.readAt !== null, createdAt: item.createdAt.toISOString() }))}
    />
  );
}

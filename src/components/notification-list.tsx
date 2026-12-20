"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BellIcon, ChevronRightIcon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { markAllNotificationsRead, markNotificationRead } from "@/lib/notification-actions";
import { NOTIFICATION_INFO, type Audience, type NotificationKind } from "@/lib/notification-types";
import { cn } from "@/lib/utils";

type ListItem = { id: string; type: NotificationKind; title: string; link: string | null; isRead: boolean; createdAt: string };

const fullDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeStyle: "short", timeZone: "America/Sao_Paulo" });
const relative = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });

/** "há 2 horas", "ontem"... Acima de 30 dias, a data curta. */
function timeAgo(iso: string, now: number) {
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000);
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ["minute", 60],
    ["hour", 3600],
    ["day", 86400],
  ];
  if (Math.abs(seconds) < 60) return "agora";
  for (let i = steps.length - 1; i >= 0; i--) {
    const [unit, size] = steps[i];
    if (Math.abs(seconds) >= size) {
      if (unit === "day" && Math.abs(seconds) > 30 * 86400) break;
      return relative.format(Math.round(seconds / size), unit);
    }
  }
  return new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

/** Lista completa (Spec 18): filtro na URL, abrir marca como lida e vai ao registro, paginação por cursor. */
export function NotificationList({
  audience,
  basePath,
  items,
  unreadOnly,
  nextCursor,
  isFirstPage,
  now,
}: {
  audience: Audience;
  basePath: string;
  items: ListItem[];
  unreadOnly: boolean;
  nextCursor: string | null;
  isFirstPage: boolean;
  now: number;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const hasUnread = items.some((item) => !item.isRead);
  const filterHref = (onlyUnread: boolean) => (onlyUnread ? `${basePath}?filtro=nao-lidas` : basePath);

  function open(item: ListItem) {
    startTransition(async () => {
      if (!item.isRead) await markNotificationRead(item.id);
      if (item.link) router.push(item.link);
    });
  }

  return (
    <section aria-labelledby="lista-notificacoes">
      <h2 id="lista-notificacoes" className="sr-only">
        Notificações
      </h2>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Filtro" className="flex rounded-md border p-1 text-sm">
          {[
            { label: "Todas", onlyUnread: false },
            { label: "Não lidas", onlyUnread: true },
          ].map(({ label, onlyUnread }) => (
            <Link
              key={label}
              href={filterHref(onlyUnread)}
              replace
              aria-current={onlyUnread === unreadOnly ? "page" : undefined}
              className={cn(
                "rounded px-3 py-1.5 font-medium text-muted-foreground transition-colors hover:text-foreground",
                onlyUnread === unreadOnly && "bg-secondary text-secondary-foreground",
              )}
            >
              {label}
            </Link>
          ))}
        </nav>
        {hasUnread && (
          <Button variant="outline" size="sm" disabled={isPending} onClick={() => startTransition(() => markAllNotificationsRead(audience))}>
            Marcar todas como lidas
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={BellIcon}
          title={unreadOnly ? "Nada pendente" : "Nenhuma notificação por aqui"}
          description={
            unreadOnly ? "Você já viu todas as suas notificações." : "Quando algo importante acontecer, você verá aqui."
          }
        />
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => open(item)}
                disabled={isPending}
                className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none disabled:opacity-70"
              >
                <span
                  className={cn("size-2 shrink-0 rounded-full", item.isRead ? "bg-transparent" : "bg-primary")}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1">
                  <span className={cn("block text-sm break-words", !item.isRead && "font-semibold")}>
                    {!item.isRead && <span className="sr-only">Não lida: </span>}
                    {item.title}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {NOTIFICATION_INFO[item.type].label} ·{" "}
                    <time dateTime={item.createdAt} title={fullDate.format(new Date(item.createdAt))}>
                      {timeAgo(item.createdAt, now)}
                    </time>
                  </span>
                </span>
                {item.link && <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      )}

      {(nextCursor || !isFirstPage) && (
        <div className="mt-4 flex justify-between gap-3">
          {!isFirstPage ? (
            <Button asChild variant="ghost" size="sm">
              <Link href={filterHref(unreadOnly)}>Mais recentes</Link>
            </Button>
          ) : (
            <span />
          )}
          {nextCursor && (
            <Button asChild variant="outline" size="sm">
              <Link href={`${filterHref(unreadOnly)}${unreadOnly ? "&" : "?"}antes=${encodeURIComponent(nextCursor)}`}>
                Mais antigas
              </Link>
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

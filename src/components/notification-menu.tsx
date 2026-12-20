"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BellIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Audience } from "@/lib/notification-types";
import { cn } from "@/lib/utils";
import { markAllNotificationsRead, markNotificationRead } from "@/lib/notification-actions";

type MenuItem = { id: string; title: string; link: string | null; isRead: boolean; createdAt: string };

const timeFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

/** Sino do painel e do portal (Spec 18): não lidas em destaque; abrir marca como lida e vai ao registro. */
export function NotificationMenu({
  items,
  unread,
  allHref,
  audience,
  className,
}: {
  items: MenuItem[];
  unread: number;
  allHref: string;
  audience: Audience;
  className?: string;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  function open(item: MenuItem) {
    startTransition(async () => {
      if (!item.isRead) await markNotificationRead(item.id);
      if (item.link) router.push(item.link);
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn("relative", className)}
          aria-label={unread > 0 ? `Notificações: ${unread} ${unread === 1 ? "não lida" : "não lidas"}` : "Notificações"}
        >
          <BellIcon className="size-5" />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex min-w-4 items-center justify-center rounded-full bg-highlight px-1 text-[10px] leading-4 font-semibold text-highlight-foreground">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 max-w-[calc(100vw-2rem)]">
        <DropdownMenuLabel className="flex items-center justify-between gap-2">
          Notificações
          {unread > 0 && (
            <button
              type="button"
              className="text-xs font-normal text-primary underline-offset-4 hover:underline"
              onClick={() => startTransition(() => markAllNotificationsRead(audience))}
            >
              Marcar todas como lidas
            </button>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {items.length === 0 ? (
          <p className="px-2 py-6 text-center text-sm text-muted-foreground">Nenhuma notificação por enquanto.</p>
        ) : (
          items.map((item) => (
            <DropdownMenuItem key={item.id} onSelect={() => open(item)} className="flex flex-col items-start gap-0.5">
              <span className={cn("text-sm", !item.isRead && "font-semibold")}>
                {!item.isRead && <span className="mr-1.5 inline-block size-2 rounded-full bg-primary" aria-label="Não lida" />}
                {item.title}
              </span>
              <span className="text-xs text-muted-foreground">{timeFormat.format(new Date(item.createdAt))}</span>
            </DropdownMenuItem>
          ))
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="justify-center text-sm font-medium text-primary">
          <Link href={allHref}>Ver todas e preferências</Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

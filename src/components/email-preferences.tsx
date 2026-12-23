"use client";

import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { setEmailPreference } from "@/lib/notification-actions";
import { NOTIFICATION_INFO, type NotificationKind } from "@/lib/notification-types";

type Preference = { type: NotificationKind; emailEnabled: boolean };

/** Liga/desliga o e-mail por tipo (Spec 18). As notificações no painel/portal não podem ser desligadas. */
export function EmailPreferences({ preferences }: { preferences: Preference[] }) {
  const [, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic(preferences, (current, changed: Preference) =>
    current.map((item) => (item.type === changed.type ? changed : item)),
  );

  function toggle(type: NotificationKind, emailEnabled: boolean) {
    startTransition(async () => {
      setOptimistic({ type, emailEnabled });
      const result = await setEmailPreference(type, emailEnabled);
      if (result.success) toast.success(result.message);
      else toast.error(result.message ?? "Não foi possível salvar.");
    });
  }

  return (
    <section id="preferencias" aria-labelledby="titulo-preferencias" className="max-w-2xl scroll-mt-24 rounded-lg border bg-card p-4 sm:p-6">
      <h2 id="titulo-preferencias" className="text-lg font-semibold">
        Notificações por e-mail
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Tudo continua registrado nas suas notificações. Aqui você escolhe o que também chega por e-mail.
      </p>
      <ul className="mt-4 flex flex-col gap-1">
        {optimistic.map(({ type, emailEnabled }) => {
          const id = `email-${type}`;
          return (
            <li key={type}>
              <label htmlFor={id} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md p-2 hover:bg-muted/60">
                <Checkbox
                  id={id}
                  checked={emailEnabled}
                  onCheckedChange={(checked) => toggle(type, checked === true)}
                  className="mt-0.5"
                />
                <span>
                  <span className="block text-sm font-medium">{NOTIFICATION_INFO[type].label}</span>
                  <span className="block text-sm text-muted-foreground">{NOTIFICATION_INFO[type].description}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

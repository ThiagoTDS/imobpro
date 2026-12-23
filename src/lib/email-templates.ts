/*
 * E-mails das notificações (Spec 18). Funções puras, testadas em email-templates.test.ts.
 * Regras: só o título da notificação e um link para o app; nada de telefone, mensagem, documento ou valores.
 * Todo texto vem escapado (o título pode conter o nome digitado por um visitante).
 */
import { NOTIFICATION_INFO, type NotificationKind } from "./notification-types";

const HTML_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

/** Assunto numa linha só: quebras de linha no assunto permitiriam injetar cabeçalhos. */
export function toSubject(text: string) {
  return text.replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim().slice(0, 150);
}

type EmailInput = { type: NotificationKind; title: string; link: string | null; siteUrl: string };

export function renderNotificationEmail({ type, title, link, siteUrl }: EmailInput) {
  const info = NOTIFICATION_INFO[type];
  const base = siteUrl.replace(/\/+$/, "");
  const home = info.audience === "owner" ? "/portal" : "/painel/notificacoes";
  // O link vem do banco, que só aceita caminhos internos (CHECK de 0012); mesmo assim, só caminho com "/" inicial.
  const target = `${base}${link?.startsWith("/") && !link.startsWith("//") ? link : home}`;
  const preferences = `${base}${info.audience === "owner" ? "/portal/notificacoes#preferencias" : "/painel/notificacoes#preferencias"}`;
  const reason = `Você recebeu este e-mail porque as notificações de "${info.label}" estão ligadas na sua conta do ImobiPro.`;

  const subject = toSubject(title);
  const text = [info.emailIntro, "", subject, "", `Abrir: ${target}`, "", "--", reason, `Preferências: ${preferences}`].join("\n");

  const html = `<!doctype html>
<html lang="pt-BR">
<body style="margin:0;padding:24px;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:8px;padding:24px">
    <p style="margin:0 0 16px;font-size:14px;font-weight:bold;color:#1e3a5f">ImobiPro</p>
    <p style="margin:0 0 8px;font-size:15px">${escapeHtml(info.emailIntro)}</p>
    <p style="margin:0 0 24px;font-size:17px;font-weight:bold">${escapeHtml(subject)}</p>
    <a href="${escapeHtml(target)}" style="display:inline-block;background:#1e3a5f;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:6px;font-size:15px">Abrir no ImobiPro</a>
    <p style="margin:32px 0 0;font-size:12px;color:#71717a">${escapeHtml(reason)}
      <a href="${escapeHtml(preferences)}" style="color:#71717a">Mudar preferências</a>.</p>
  </div>
</body>
</html>`;

  return { subject, html, text };
}

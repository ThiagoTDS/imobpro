import "server-only";

/*
 * Envio de e-mail transacional pela API HTTP do Resend (D1 do plano das Fases 7 e 8).
 * Sem RESEND_API_KEY/EMAIL_FROM o envio fica desligado: as notificações continuam no painel
 * e os e-mails esperam na fila (email_status = 'pending') até o serviço ser configurado.
 */

export function isEmailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

type SendEmailInput = { to: string; subject: string; html: string; text: string; idempotencyKey: string };

/** Devolve null em caso de sucesso ou uma mensagem curta de erro (sem o destinatário nem o conteúdo). */
export async function sendEmail({ to, subject, html, text, idempotencyKey }: SendEmailInput): Promise<string | null> {
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        // O mesmo id de notificação nunca gera dois e-mails, mesmo se o cron e o after() tentarem juntos.
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, html, text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.ok) return null;
    // Só o status: o corpo do erro pode repetir o endereço do destinatário.
    return `Resend respondeu HTTP ${response.status}`;
  } catch (error) {
    return error instanceof Error ? error.name : "erro desconhecido";
  }
}

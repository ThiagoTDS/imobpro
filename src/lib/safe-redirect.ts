/** Aceita só caminhos internos ("/painel"), bloqueando redirecionamento aberto ("//site.com", "https://..."). */
export function safeRedirectPath(next: string | null | undefined, fallback = "/painel") {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}

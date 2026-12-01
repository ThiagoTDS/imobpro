import type { AuthError } from "@supabase/supabase-js";

const MESSAGES: Record<string, string> = {
  invalid_credentials: "E-mail ou senha incorretos.",
  email_not_confirmed: "Confirme seu e-mail antes de entrar. Procure o link na sua caixa de entrada.",
  user_already_exists: "Este e-mail já tem cadastro. Entre ou recupere a senha.",
  email_exists: "Este e-mail já tem cadastro. Entre ou recupere a senha.",
  weak_password: "Escolha uma senha mais forte, com letras e números.",
  same_password: "A nova senha precisa ser diferente da atual.",
  email_address_invalid: "Este endereço de e-mail não é aceito.",
  over_email_send_rate_limit: "Muitos e-mails enviados em pouco tempo. Aguarde alguns minutos e tente de novo.",
  over_request_rate_limit: "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente de novo.",
  signup_disabled: "Novos cadastros estão temporariamente desativados.",
  session_not_found: "Seu link expirou. Peça um novo.",
};

/** Traduz um erro do Supabase Auth para uma mensagem em português. */
export function translateAuthError(error: AuthError) {
  return (error.code && MESSAGES[error.code]) || "Não foi possível concluir agora. Tente de novo em instantes.";
}

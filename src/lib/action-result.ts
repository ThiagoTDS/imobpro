/** Retorno padrão das Server Actions: sucesso, mensagem para o usuário e erros por campo. */
export type ActionResult<Code extends string = string> = {
  success: boolean;
  message?: string;
  errors?: Record<string, string[] | undefined>;
  /** Código para a UI reagir a um caso específico (ex.: mostrar "reenviar e-mail"). */
  code?: Code;
};

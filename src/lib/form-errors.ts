import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/action-result";

/**
 * Leva o retorno de uma Server Action para o formulário: erros nos campos e mensagem geral em toast.
 * Recebe só `setError`, então serve também para formulários cujo schema transforma os valores.
 */
export function applyActionErrors<T extends FieldValues>(form: { setError: UseFormSetError<T> }, result: ActionResult) {
  for (const [field, messages] of Object.entries(result.errors ?? {})) {
    if (messages?.[0]) form.setError(field as Path<T>, { message: messages[0] });
  }
  if (result.message) toast.error(result.message);
}

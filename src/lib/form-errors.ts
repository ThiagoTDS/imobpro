import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/action-result";

/** Leva o retorno de uma Server Action para o formulário: erros nos campos e mensagem geral em toast. */
export function applyActionErrors<T extends FieldValues>(form: UseFormReturn<T>, result: ActionResult) {
  for (const [field, messages] of Object.entries(result.errors ?? {})) {
    if (messages?.[0]) form.setError(field as Path<T>, { message: messages[0] });
  }
  if (result.message) toast.error(result.message);
}

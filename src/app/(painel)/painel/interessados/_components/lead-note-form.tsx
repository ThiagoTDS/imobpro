"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { addLeadNote } from "../actions/lead-tracking";

/** Observações não se editam nem se apagam: corrigir é registrar outra. */
export function LeadNoteForm({ leadId }: { leadId: string }) {
  const [isPending, startTransition] = useTransition();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await addLeadNote(leadId, body);
      if (result.success) {
        setBody("");
        setError(null);
        toast.success(result.message);
      } else {
        setError(result.errors?.body?.[0] ?? result.message ?? "Não foi possível registrar.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="mb-6 space-y-2">
      <label htmlFor="lead-note" className="block text-sm font-medium">
        Registrar observação
      </label>
      <Textarea
        id="lead-note"
        value={body}
        onChange={(event) => setBody(event.target.value)}
        rows={3}
        maxLength={2000}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? "lead-note-error" : undefined}
        placeholder="Ex.: Ligou pedindo visita no sábado de manhã."
      />
      {error && (
        <p id="lead-note-error" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" size="sm" disabled={isPending || body.trim() === ""}>
        {isPending ? "Registrando..." : "Registrar"}
      </Button>
    </form>
  );
}

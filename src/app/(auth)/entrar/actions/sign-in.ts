"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { createClient } from "@/lib/supabase/server";
import { translateAuthError } from "../../auth-errors";
import { signInSchema, type SignInInput } from "../../schemas";

export async function signIn(
  input: SignInInput,
  next?: string | null,
): Promise<ActionResult<"email_not_confirmed">> {
  const validation = signInSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, errors: z.flattenError(validation.error).fieldErrors };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(validation.data);

  if (error) {
    return {
      success: false,
      message: translateAuthError(error),
      code: error.code === "email_not_confirmed" ? "email_not_confirmed" : undefined,
    };
  }

  redirect(safeRedirectPath(next));
}

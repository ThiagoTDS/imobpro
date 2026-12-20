import { createAdminClient } from "@/lib/supabase/admin";
import { getContract } from "../../data-access/contracts";
import { pdfHeaders } from "../../templates/render";

/** Download do PDF guardado (nunca regerado): só o corretor dono; outro corretor recebe 404. */
export async function GET(_request: Request, { params }: RouteContext<"/painel/contratos/[id]/pdf">) {
  const { id } = await params;
  const { contract, propertyCode } = await getContract(id);

  const { data, error } = await createAdminClient().storage.from("contracts").download(contract.storagePath);
  if (error || !data) {
    console.error("download de contrato", contract.id, error?.message);
    return new Response("Arquivo indisponível.", { status: 500 });
  }

  const date = contract.createdAt.toISOString().slice(0, 10);
  return new Response(data, { headers: pdfHeaders(`contrato-${propertyCode}-${date}.pdf`) });
}

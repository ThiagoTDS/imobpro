import { notFound } from "next/navigation";
import { CONTRACT_TYPE_PARAMS } from "@/lib/contracts";
import { requireBroker } from "@/lib/session";
import { pdfHeaders, renderContractPdf } from "../../templates/render";

/** Modelo em branco (venda ou locação) para preencher à mão. Exige corretor logado. */
export async function GET(_request: Request, { params }: RouteContext<"/painel/contratos/modelos/[tipo]">) {
  await requireBroker();
  const { tipo } = await params;
  const type = CONTRACT_TYPE_PARAMS[tipo];
  if (!type) notFound();

  const { buffer } = await renderContractPdf(type);
  return new Response(new Uint8Array(buffer), { headers: pdfHeaders(`modelo-contrato-${tipo}.pdf`) });
}

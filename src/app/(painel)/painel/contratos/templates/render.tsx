import "server-only";
import { createHash } from "node:crypto";
import { renderToBuffer } from "@react-pdf/renderer";
import type { ContractSnapshot, ContractType } from "@/lib/contracts";
import { ContractDocument } from "./contract-document";

/** PDF do contrato (ou do modelo em branco, sem `data`) e o SHA-256 do arquivo. */
export async function renderContractPdf(type: ContractType, data?: ContractSnapshot) {
  const buffer = await renderToBuffer(<ContractDocument type={type} data={data} />);
  return { buffer, sha256: createHash("sha256").update(buffer).digest("hex") };
}

export const pdfHeaders = (filename: string) => ({
  "Content-Type": "application/pdf",
  "Content-Disposition": `attachment; filename="${filename}"`,
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
});

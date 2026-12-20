import "server-only";
import { requireBroker } from "@/lib/session";

/** Perfil do corretor logado, pronto para o formulário (campos nulos viram ""). */
export async function getBrokerProfile() {
  const { broker, email } = await requireBroker();

  return {
    email,
    fullName: broker.fullName,
    phone: broker.phone ?? "",
    whatsapp: broker.whatsapp ?? "",
    slug: broker.slug ?? "",
    creci: broker.creci ?? "",
  };
}

export type BrokerProfile = Awaited<ReturnType<typeof getBrokerProfile>>;

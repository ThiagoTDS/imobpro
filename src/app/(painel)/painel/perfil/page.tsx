import { Suspense } from "react";
import type { Metadata } from "next";
import { PageSkeleton } from "@/components/loading-skeleton";
import { PageHeader } from "@/components/page-header";
import { ProfileForm } from "./_components/profile-form";
import { getBrokerProfile } from "./data-access/get-broker-profile";

export const metadata: Metadata = { title: "Perfil" };

/** Lê a sessão e o perfil: renderizado dentro de Suspense (Cache Components). */
async function ProfileSection() {
  const profile = await getBrokerProfile();
  return <ProfileForm profile={profile} />;
}

export default function PerfilPage() {
  return (
    <>
      <PageHeader title="Perfil" description="Seus dados de contato e o endereço da sua vitrine." />
      <Suspense fallback={<PageSkeleton rows={4} />}>
        <ProfileSection />
      </Suspense>
    </>
  );
}

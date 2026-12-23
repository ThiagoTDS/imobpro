import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { DemoAccess } from "@/components/demo-access";
import { Skeleton } from "@/components/ui/skeleton";
import { SignInForm } from "./_components/sign-in-form";

export const metadata: Metadata = { title: "Entrar" };

export default function EntrarPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Entrar</h1>
      <p className="mt-1 mb-6 text-muted-foreground">Acesse seu painel com e-mail e senha.</p>
      {/* useSearchParams (next, erro) só existe no request: fica atrás de Suspense. */}
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <SignInForm />
      </Suspense>
      <DemoAccess className="mt-6" />
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Ainda não tem conta?{" "}
        <Link href="/cadastro" className="font-medium text-primary underline-offset-4 hover:underline">
          Criar conta
        </Link>
      </p>
    </>
  );
}

import Link from "next/link";

/** Vitrine pública: sem sessão, sem menu de gestão. O cabeçalho com o corretor fica em cada página. */
export default function VitrineLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <div className="flex-1">{children}</div>
      <footer className="border-t py-6 text-center text-sm text-muted-foreground">
        Vitrine criada com{" "}
        <Link href="/" className="font-medium text-foreground underline-offset-4 hover:underline">
          ImobiPro
        </Link>
      </footer>
    </div>
  );
}

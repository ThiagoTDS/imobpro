import Link from "next/link";
import { KeyRoundIcon, StoreIcon, UsersIcon } from "lucide-react";
import { Logo } from "@/components/logo";
import { Badge } from "@/components/ui/badge";
import { DemoAccess } from "@/components/demo-access";
import { Button } from "@/components/ui/button";

const FEATURES = [
  {
    icon: UsersIcon,
    title: "Proprietários e coproprietários",
    text: "Um imóvel com vários donos, um dono com vários imóveis. Consulte a carteira pelos dois lados.",
  },
  {
    icon: KeyRoundIcon,
    title: "Venda e aluguel separados",
    text: "Cada modalidade tem seu próprio valor e status. Alugar não tira o imóvel da venda.",
  },
  {
    icon: StoreIcon,
    title: "Vitrine com o seu nome",
    text: "Um endereço só seu para divulgar os imóveis disponíveis e receber contatos pelo WhatsApp.",
  },
];

const FACADE_ROWS = 6;
const FACADE_COLUMNS = 5;
const LIT_WINDOW = 13;

/** Fachada desenhada em grade: a janela acesa é o imóvel em evidência. */
function Facade() {
  return (
    <div
      aria-hidden="true"
      className="grid aspect-[5/6] grid-cols-5 gap-2 rounded-t-lg bg-primary p-4 sm:gap-3 sm:p-6 dark:bg-secondary"
    >
      {Array.from({ length: FACADE_ROWS * FACADE_COLUMNS }, (_, index) => (
        <span
          key={index}
          className={
            index === LIT_WINDOW
              ? "rounded-sm bg-highlight shadow-[0_0_24px_var(--highlight)]"
              : "rounded-sm bg-primary-foreground/15 dark:bg-foreground/10"
          }
        />
      ))}
    </div>
  );
}

function ListingPreview() {
  return (
    <figure className="mx-auto w-full max-w-sm overflow-hidden rounded-lg border bg-card shadow-[0_24px_48px_-24px_rgb(22_35_31/0.35)]">
      <Facade />
      <figcaption className="space-y-4 p-5">
        <div>
          <p className="font-heading text-lg font-semibold">Apartamento 3 quartos</p>
          <p className="text-sm text-muted-foreground">Pinheiros, São Paulo</p>
        </div>
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-md bg-muted p-3">
            <dt className="text-muted-foreground">Venda</dt>
            <dd className="mt-1 font-semibold">R$ 890.000</dd>
            <dd className="mt-2">
              <Badge>Disponível</Badge>
            </dd>
          </div>
          <div className="rounded-md bg-muted p-3">
            <dt className="text-muted-foreground">Aluguel</dt>
            <dd className="mt-1 font-semibold">R$ 4.200/mês</dd>
            <dd className="mt-2">
              <Badge variant="secondary">Alugado</Badge>
            </dd>
          </div>
        </dl>
      </figcaption>
    </figure>
  );
}

export default function HomePage() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-8">
        <Logo className="text-primary" />
        <Button variant="ghost" asChild>
          <Link href="/entrar">Entrar</Link>
        </Button>
      </header>

      <main className="flex-1">
        <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 py-12 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:py-20">
          <div>
            <h1 className="text-4xl leading-[1.05] font-bold sm:text-6xl">
              Sua carteira de imóveis, do proprietário à vitrine.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted-foreground">
              O ImobiPro organiza proprietários, imóveis e interessados do corretor autônomo e publica
              os imóveis disponíveis numa vitrine com o seu nome.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button size="lg" asChild>
                <Link href="/cadastro">Criar minha conta</Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/entrar">Já tenho conta</Link>
              </Button>
            </div>
            <DemoAccess className="mt-6 max-w-xl" />
          </div>
          <ListingPreview />
        </section>

        <section className="border-t bg-card">
          <ul className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-14 sm:px-8 md:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <Icon className="mb-4 size-6 text-primary" aria-hidden="true" />
                <h2 className="text-lg font-semibold">{title}</h2>
                <p className="mt-2 text-muted-foreground">{text}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="mx-auto w-full max-w-6xl px-4 py-8 text-sm text-muted-foreground sm:px-8">
        ImobiPro, gestão imobiliária para corretores autônomos.
      </footer>
    </div>
  );
}

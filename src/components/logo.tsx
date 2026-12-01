import Link from "next/link";
import { cn } from "@/lib/utils";

/** Marca ImobiPro: telhado em duas águas + nome. Herda a cor do texto (`currentColor`). */
export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-2 font-heading text-lg font-semibold", className)}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6">
        <path d="M2 12 12 3l10 9" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M6 10.5V20h12v-9.5" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinejoin="round" />
        <rect x="10" y="13" width="4" height="7" rx="0.5" fill="currentColor" />
      </svg>
      ImobiPro
    </Link>
  );
}

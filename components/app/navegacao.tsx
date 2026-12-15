"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export type LinkNav = { href: string; rotulo: string };

function ativo(caminho: string, href: string) {
  return href === "/" ? caminho === "/" : caminho === href || caminho.startsWith(`${href}/`);
}

export function NavegacaoLateral({ itens }: { itens: LinkNav[] }) {
  const caminho = usePathname();
  return (
    <nav className="flex flex-col gap-1">
      {itens.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          className={cn(
            "rounded-md px-3 py-2 text-sm transition-colors",
            ativo(caminho, i.href)
              ? "bg-ouro-500/10 text-ouro-100 ring-ouro-500/25 ring-1"
              : "text-zinc-400 hover:bg-white/5 hover:text-zinc-100",
          )}
        >
          {i.rotulo}
        </Link>
      ))}
    </nav>
  );
}

export function NavegacaoCelular({ itens }: { itens: LinkNav[] }) {
  const caminho = usePathname();
  return (
    <nav className="border-ouro-500/15 bg-preto-950/95 fixed inset-x-0 bottom-0 z-20 flex border-t backdrop-blur md:hidden">
      {itens.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          className={cn(
            "flex-1 px-1 py-3 text-center text-[11px] font-medium",
            ativo(caminho, i.href) ? "text-ouro-200" : "text-zinc-500",
          )}
        >
          {i.rotulo}
        </Link>
      ))}
    </nav>
  );
}

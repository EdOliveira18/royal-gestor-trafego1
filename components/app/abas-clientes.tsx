import Link from "next/link";
import { cn } from "@/lib/utils";

/** Alternância Lista | Calendário na área de Clientes. */
export function AbasClientes({ atual }: { atual: "lista" | "calendario" }) {
  const item = (href: string, id: typeof atual, rotulo: string) => (
    <Link
      href={href}
      className={cn(
        "rounded-md px-3 py-1.5 text-sm",
        atual === id ? "bg-ouro-500/15 text-ouro-100 ring-ouro-500/30 ring-1" : "text-zinc-400 hover:text-zinc-200",
      )}
    >
      {rotulo}
    </Link>
  );
  return (
    <div className="mb-4 inline-flex gap-1 rounded-lg border border-white/10 p-1">
      {item("/clientes", "lista", "Lista")}
      {item("/clientes/calendario", "calendario", "Calendário")}
    </div>
  );
}

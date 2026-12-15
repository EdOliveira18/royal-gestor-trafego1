"use client";

import { useActionState } from "react";
import { Botao } from "@/components/ui/button";
import { Campo, Rotulo, Selecao } from "@/components/ui/input";
import { NOME_PAPEL, PAPEIS } from "@/lib/papeis";
import { convidarUsuario, type EstadoConvite } from "./acoes";

export function FormularioConvite() {
  const [estado, acao, pendente] = useActionState<EstadoConvite, FormData>(convidarUsuario, {});
  return (
    <form action={acao} className="grid gap-3 md:grid-cols-[1fr_1fr_180px_auto] md:items-end">
      <div>
        <Rotulo htmlFor="nome">Nome</Rotulo>
        <Campo id="nome" name="nome" required />
      </div>
      <div>
        <Rotulo htmlFor="email-convite">E-mail</Rotulo>
        <Campo id="email-convite" name="email" type="email" required />
      </div>
      <div>
        <Rotulo htmlFor="papel">Papel</Rotulo>
        <Selecao id="papel" name="papel" defaultValue="gestor_trafego">
          {PAPEIS.map((p) => (
            <option key={p} value={p}>
              {NOME_PAPEL[p]}
            </option>
          ))}
        </Selecao>
      </div>
      <Botao disabled={pendente}>Convidar</Botao>
      {estado.erro && (
        <p role="alert" className="text-sm text-red-300 md:col-span-4">
          {estado.erro}
        </p>
      )}
      {estado.ok && <p className="text-sm text-emerald-300 md:col-span-4">{estado.ok}</p>}
    </form>
  );
}

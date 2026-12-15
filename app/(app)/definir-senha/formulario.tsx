"use client";

import { useActionState } from "react";
import { Botao } from "@/components/ui/button";
import { Campo, Rotulo } from "@/components/ui/input";
import { definirSenha } from "./acoes";

export function FormularioSenha() {
  const [estado, acao, pendente] = useActionState(definirSenha, {});
  return (
    <form action={acao} className="max-w-sm space-y-4">
      <div>
        <Rotulo htmlFor="senha">Nova senha</Rotulo>
        <Campo id="senha" name="senha" type="password" autoComplete="new-password" required minLength={10} />
      </div>
      <div>
        <Rotulo htmlFor="confirmacao">Repita a senha</Rotulo>
        <Campo id="confirmacao" name="confirmacao" type="password" autoComplete="new-password" required />
      </div>
      {estado.erro && (
        <p role="alert" className="text-sm text-red-300">
          {estado.erro}
        </p>
      )}
      <Botao disabled={pendente}>Salvar senha</Botao>
    </form>
  );
}

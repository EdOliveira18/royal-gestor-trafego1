"use client";

import { useActionState, useState } from "react";
import { Botao } from "@/components/ui/button";
import { Campo, Rotulo } from "@/components/ui/input";
import { entrarComLink, entrarComSenha, type EstadoLogin } from "./acoes";

export function FormularioLogin() {
  const [modo, setModo] = useState<"senha" | "link">("senha");
  const [estadoSenha, acaoSenha, pendenteSenha] = useActionState<EstadoLogin, FormData>(entrarComSenha, {});
  const [estadoLink, acaoLink, pendenteLink] = useActionState<EstadoLogin, FormData>(entrarComLink, {});
  const estado = modo === "senha" ? estadoSenha : estadoLink;

  return (
    <form action={modo === "senha" ? acaoSenha : acaoLink} className="space-y-4">
      <div>
        <Rotulo htmlFor="email">E-mail</Rotulo>
        <Campo
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="voce@assessoriaroyal.com.br"
        />
      </div>
      {modo === "senha" && (
        <div>
          <Rotulo htmlFor="senha">Senha</Rotulo>
          <Campo id="senha" name="senha" type="password" autoComplete="current-password" required />
        </div>
      )}
      {estado.erro && (
        <p role="alert" className="text-sm text-red-300">
          {estado.erro}
        </p>
      )}
      {estado.aviso && <p className="text-sm text-emerald-300">{estado.aviso}</p>}
      <Botao type="submit" className="w-full" disabled={pendenteSenha || pendenteLink}>
        {modo === "senha" ? "Entrar" : "Enviar link de acesso"}
      </Botao>
      <button
        type="button"
        onClick={() => setModo(modo === "senha" ? "link" : "senha")}
        className="hover:text-ouro-200 w-full text-center text-xs text-zinc-400 underline-offset-4 hover:underline"
      >
        {modo === "senha" ? "Prefiro receber um link por e-mail" : "Entrar com senha"}
      </button>
    </form>
  );
}

"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { Botao } from "@/components/ui/button";
import { Campo, Rotulo } from "@/components/ui/input";
import { AreaTexto } from "@/components/ui/textarea";
import type { EstadoForm } from "../acoes";

type Acao = (estado: EstadoForm, form: FormData) => Promise<EstadoForm>;

function Retorno({ estado }: { estado: EstadoForm }) {
  if (estado.erro)
    return (
      <p role="alert" className="text-sm text-red-300">
        {estado.erro}
      </p>
    );
  if (estado.ok) return <p className="text-sm text-emerald-300">{estado.ok}</p>;
  return null;
}

/** Envia sem o reset automático do React (um erro não apaga o que foi digitado). */
function aoEnviar(enviar: (f: FormData) => void) {
  return (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const dados = new FormData(e.currentTarget);
    startTransition(() => enviar(dados));
  };
}

export function FormularioNota({ acao }: { acao: Acao }) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  const ref = useRef<HTMLFormElement>(null);
  // Nota salva: limpa o campo para a próxima
  useEffect(() => {
    if (estado.ok) ref.current?.reset();
  }, [estado]);
  return (
    <form ref={ref} onSubmit={aoEnviar(enviar)} className="space-y-2">
      <AreaTexto
        name="texto"
        placeholder="O que você fez hoje nesta conta (entra no resumo do cliente)…"
        className="min-h-16"
      />
      <div className="flex items-center gap-3">
        <Botao tamanho="peq" disabled={pendente}>
          Salvar nota
        </Botao>
        <Retorno estado={estado} />
      </div>
    </form>
  );
}

type Briefing = Record<string, string | boolean | string[] | null | undefined>;
const juntar = (v: unknown, sep: string) => (Array.isArray(v) ? v.join(sep) : ((v as string) ?? ""));

export function FormularioBriefing({
  acao,
  valores,
  podeEditar,
}: {
  acao: Acao;
  valores: Briefing;
  podeEditar: boolean;
}) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  const area = (nome: string, rotulo: string, dica?: string) => (
    <div>
      <Rotulo htmlFor={nome}>{rotulo}</Rotulo>
      <AreaTexto
        id={nome}
        name={nome}
        defaultValue={juntar(valores[nome], ", ")}
        disabled={!podeEditar}
        placeholder={dica}
      />
    </div>
  );
  return (
    <form onSubmit={aoEnviar(enviar)} className="grid gap-4 md:grid-cols-2">
      {area("diferenciais", "Diferenciais")}
      {area("perfil_cliente_ideal", "Perfil do cliente ideal")}
      {area("provas", "Provas (depoimentos e cases)")}
      {area("restricoes", "O que não pode ser dito", "Ex.: não falar de preço, não prometer prazo")}
      {area("cidades_atendidas", "Cidades atendidas", "Separe por vírgula")}
      {area("ambientes_foco", "Ambientes em foco", "Ex.: cozinha, closet")}
      <div>
        <Rotulo htmlFor="tempo_mercado">Tempo de mercado</Rotulo>
        <Campo
          id="tempo_mercado"
          name="tempo_mercado"
          defaultValue={juntar(valores.tempo_mercado, "")}
          disabled={!podeEditar}
        />
      </div>
      <div>
        <Rotulo htmlFor="projetos_entregues">Projetos entregues</Rotulo>
        <Campo
          id="projetos_entregues"
          name="projetos_entregues"
          defaultValue={juntar(valores.projetos_entregues, "")}
          disabled={!podeEditar}
        />
      </div>
      <div>
        <Rotulo htmlFor="garantia">Garantia</Rotulo>
        <Campo id="garantia" name="garantia" defaultValue={juntar(valores.garantia, "")} disabled={!podeEditar} />
      </div>
      <div>
        <Rotulo htmlFor="links_fotos">Links de fotos</Rotulo>
        <AreaTexto
          id="links_fotos"
          name="links_fotos"
          defaultValue={juntar(valores.links_fotos, "\n")}
          disabled={!podeEditar}
          className="min-h-16"
          placeholder="Um link por linha"
        />
      </div>
      <label className="flex items-center gap-2 text-sm text-zinc-300">
        <input
          type="checkbox"
          name="fabrica_propria"
          defaultChecked={!!valores.fabrica_propria}
          disabled={!podeEditar}
          className="accent-ouro-500"
        />
        Tem fábrica própria
      </label>
      {podeEditar && (
        <div className="flex items-center gap-3 md:col-span-2">
          <Botao disabled={pendente}>Salvar briefing</Botao>
          <Retorno estado={estado} />
        </div>
      )}
    </form>
  );
}

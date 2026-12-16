"use client";

import { startTransition, useActionState } from "react";
import { Botao } from "@/components/ui/button";
import { Campo, Rotulo, Selecao } from "@/components/ui/input";
import { AreaTexto } from "@/components/ui/textarea";
import type { EstadoForm } from "./acoes";

type Valores = Record<string, string | number | boolean | null | undefined>;
type Pessoa = { id: string; nome: string; papel: string };

function Item({
  nome,
  rotulo,
  valores,
  estado,
  dica,
  ...props
}: {
  nome: string;
  rotulo: string;
  valores: Valores;
  estado: EstadoForm;
  dica?: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  const erro = estado.campos?.[nome];
  return (
    <div>
      <Rotulo htmlFor={nome}>{rotulo}</Rotulo>
      <Campo
        id={nome}
        name={nome}
        defaultValue={(valores[nome] as string | number | undefined) ?? ""}
        aria-invalid={!!erro}
        className={erro ? "border-red-500/60" : undefined}
        {...props}
      />
      {erro ? (
        <p className="mt-1 text-xs text-red-300">{erro}</p>
      ) : dica ? (
        <p className="mt-1 text-xs text-zinc-500">{dica}</p>
      ) : null}
    </div>
  );
}

export function FormularioCliente({
  acao,
  valores = {},
  equipe,
  podeEscolherGestor,
}: {
  acao: (estado: EstadoForm, form: FormData) => Promise<EstadoForm>;
  valores?: Valores;
  equipe: Pessoa[];
  podeEscolherGestor: boolean;
}) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  // Depois de um erro, os campos voltam com o que foi digitado
  const atuais: Valores = estado.valores
    ? {
        ...valores,
        ...estado.valores,
        envio_resumo_automatico: estado.valores.envio_resumo_automatico === "on",
        cliente_aprova_criativo: estado.valores.cliente_aprova_criativo === "on",
      }
    : valores;
  const p = { valores: atuais, estado };
  const secao = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3";
  const titulo = "mb-3 mt-6 font-titulo text-lg text-ouro-100 first:mt-0";

  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        // Envio fora da prop "action" para o React não limpar o formulário (erro não apaga o que foi digitado)
        e.preventDefault();
        const dados = new FormData(e.currentTarget);
        startTransition(() => enviar(dados));
      }}
    >
      <h3 className={titulo}>Identificação</h3>
      <div className={secao}>
        <Item nome="nome_fantasia" rotulo="Nome da loja" required {...p} />
        <Item
          nome="codigo"
          rotulo="Código (nomenclatura)"
          required
          dica="Ex.: PORTES. Usado no nome das campanhas."
          {...p}
        />
        <div>
          <Rotulo htmlFor="status">Situação</Rotulo>
          <Selecao id="status" name="status" defaultValue={String(atuais.status ?? "onboarding")}>
            <option value="onboarding">Onboarding</option>
            <option value="ativo">Ativo</option>
            <option value="pausado">Pausado</option>
            <option value="encerrado">Encerrado</option>
          </Selecao>
        </div>
        <Item nome="cidade" rotulo="Cidade" {...p} />
        <Item nome="uf" rotulo="UF" maxLength={2} {...p} />
        <Item nome="endereco_loja" rotulo="Endereço da loja" {...p} />
        <Item nome="latitude" rotulo="Latitude da loja" inputMode="decimal" {...p} />
        <Item nome="longitude" rotulo="Longitude da loja" inputMode="decimal" {...p} />
        <Item nome="raio_padrao_km" rotulo="Raio padrão (km)" inputMode="decimal" dica="Sugestão: 15 km." {...p} />
      </div>

      <h3 className={titulo}>Canais</h3>
      <div className={secao}>
        <Item nome="instagram" rotulo="Instagram" placeholder="@loja" {...p} />
        <Item nome="site" rotulo="Site" type="url" placeholder="https://" {...p} />
        <Item
          nome="politica_privacidade_url"
          rotulo="Política de privacidade"
          type="url"
          placeholder="https://"
          dica="Obrigatória para o formulário de cadastro na Meta."
          {...p}
        />
      </div>

      <h3 className={titulo}>Responsáveis e escopo</h3>
      <div className={secao}>
        {podeEscolherGestor && (
          <div>
            <Rotulo htmlFor="gestor_trafego_id">Gestor de tráfego</Rotulo>
            <Selecao
              id="gestor_trafego_id"
              name="gestor_trafego_id"
              defaultValue={String(atuais.gestor_trafego_id ?? "")}
            >
              <option value="">— escolher —</option>
              {equipe
                .filter((e) => e.papel === "gestor_trafego" || e.papel === "admin")
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nome}
                  </option>
                ))}
            </Selecao>
          </div>
        )}
        <div>
          <Rotulo htmlFor="cs_id">CS / Projetos</Rotulo>
          <Selecao id="cs_id" name="cs_id" defaultValue={String(atuais.cs_id ?? "")}>
            <option value="">— nenhum —</option>
            {equipe
              .filter((e) => e.papel === "cs")
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nome}
                </option>
              ))}
          </Selecao>
        </div>
        <Item nome="programa" rotulo="Programa contratado" dica="Só o nome do programa, sem valor." {...p} />
        <Item nome="data_inicio" rotulo="Início" type="date" {...p} />
        <Item nome="data_proxima_reuniao_mensal" rotulo="Próxima reunião mensal" type="date" {...p} />
        <Item nome="criativos_mes_contratados" rotulo="Criativos por mês" inputMode="numeric" {...p} />
        <Item nome="verba_diaria_brl" rotulo="Verba diária de anúncios (R$)" inputMode="decimal" {...p} />
        <Item nome="cpl_alvo_brl" rotulo="Custo por lead alvo (R$)" inputMode="decimal" {...p} />
        <Item nome="leads_mes_meta" rotulo="Meta de leads por mês" inputMode="numeric" {...p} />
      </div>

      <h3 className={titulo}>Contato e mensagens</h3>
      <div className={secao}>
        <Item nome="contato_nome" rotulo="Nome do contato" {...p} />
        <Item
          nome="contato_whatsapp"
          rotulo="WhatsApp do contato"
          inputMode="tel"
          placeholder="(12) 99999-0000"
          {...p}
        />
        <Item nome="ghl_contact_id" rotulo="ID do contato no GHL" dica="Subconta Assessoria Royal." {...p} />
      </div>
      <div className="flex flex-wrap gap-6 pt-2 text-sm text-zinc-300">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            name="envio_resumo_automatico"
            defaultChecked={!!atuais.envio_resumo_automatico}
            className="accent-ouro-500"
          />
          Enviar o resumo diário sem aprovação
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            name="cliente_aprova_criativo"
            defaultChecked={!!atuais.cliente_aprova_criativo}
            className="accent-ouro-500"
          />
          Cliente aprova os criativos antes
        </label>
      </div>

      <h3 className={titulo}>Observações</h3>
      <AreaTexto
        name="observacoes"
        defaultValue={(atuais.observacoes as string) ?? ""}
        placeholder="Sem valores de contrato."
      />
      {estado.campos?.observacoes && <p className="text-xs text-red-300">{estado.campos.observacoes}</p>}

      <div className="flex items-center gap-4 pt-4">
        <Botao disabled={pendente}>{pendente ? "Salvando…" : "Salvar cadastro"}</Botao>
        {estado.erro && (
          <p role="alert" className="text-sm text-red-300">
            {estado.erro}
          </p>
        )}
        {estado.ok && <p className="text-sm text-emerald-300">{estado.ok}</p>}
      </div>
    </form>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { CabecalhoPagina } from "@/components/app/cabecalho";
import { Selo } from "@/components/ui/badge";
import { Cartao, DescricaoCartao, TituloCartao } from "@/components/ui/card";
import { exigirPerfil } from "@/lib/auth";
import { historicoDoCliente, listarEquipe, metricasDoCliente, obterCliente } from "@/lib/dados/clientes";
import { nomeAmigavelAnuncio } from "@/lib/domain/metricas";
import { formatarBRL, formatarDataHora } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { adicionarNota, salvarBriefing, salvarCliente } from "../acoes";
import { FormularioCliente } from "../formulario-cliente";
import { FormularioBriefing, FormularioNota } from "./formularios";
import { Grafico30Dias } from "./grafico";

const ABAS = [
  { id: "visao", rotulo: "Visão geral" },
  { id: "historico", rotulo: "Histórico" },
  { id: "cadastro", rotulo: "Cadastro e briefing" },
] as const;

type Totais = { investimento: number; leads: number; cpl: number | null };

function Numeros({ titulo, t }: { titulo: string; t: Totais }) {
  return (
    <Cartao>
      <DescricaoCartao>{titulo}</DescricaoCartao>
      <div className="mt-2 grid grid-cols-3 gap-2 text-center">
        <div>
          <div className="font-titulo text-ouro-100 text-xl tabular-nums">{formatarBRL(t.investimento)}</div>
          <div className="text-[11px] text-zinc-500 uppercase">Investimento</div>
        </div>
        <div>
          <div className="font-titulo text-ouro-100 text-xl tabular-nums">{t.leads}</div>
          <div className="text-[11px] text-zinc-500 uppercase">Leads</div>
        </div>
        <div>
          <div className="font-titulo text-ouro-100 text-xl tabular-nums">
            {t.cpl === null ? "—" : formatarBRL(t.cpl)}
          </div>
          <div className="text-[11px] text-zinc-500 uppercase">Custo por lead</div>
        </div>
      </div>
    </Cartao>
  );
}

export default async function PaginaCliente({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ aba?: string }>;
}) {
  const perfil = await exigirPerfil(["admin", "gestor_trafego", "cs"]);
  const { id } = await params;
  const { aba = "visao" } = await searchParams;
  const dados = await obterCliente(id);
  if (!dados) notFound();
  const { cliente, briefing, contas } = dados;
  const gere =
    perfil.papel === "admin" || (perfil.papel === "gestor_trafego" && cliente.gestor_trafego_id === perfil.id);

  return (
    <>
      <CabecalhoPagina
        titulo={cliente.nome_fantasia}
        descricao={`${cliente.codigo}${cliente.cidade ? ` · ${cliente.cidade}/${cliente.uf ?? ""}` : ""}`}
        acoes={<Selo cor={cliente.status === "ativo" ? "verde" : "ouro"}>{cliente.status}</Selo>}
      />
      <nav className="mb-6 flex gap-1 overflow-x-auto border-b border-white/5">
        {ABAS.map((a) => (
          <Link
            key={a.id}
            href={`?aba=${a.id}`}
            className={cn(
              "border-b-2 px-3 py-2 text-sm whitespace-nowrap",
              aba === a.id ? "border-ouro-400 text-ouro-100" : "border-transparent text-zinc-400 hover:text-zinc-200",
            )}
          >
            {a.rotulo}
          </Link>
        ))}
      </nav>

      {aba === "visao" && <AbaVisao id={id} semConta={!contas.length} />}
      {aba === "historico" && <AbaHistorico id={id} podeAnotar={gere} />}
      {aba === "cadastro" && (
        <div className="space-y-6">
          <Cartao>
            <TituloCartao className="mb-4">Cadastro</TituloCartao>
            {gere ? (
              <FormularioCliente
                acao={salvarCliente.bind(null, id)}
                valores={cliente as Record<string, string | number | boolean | null>}
                equipe={await listarEquipe()}
                podeEscolherGestor={perfil.papel === "admin"}
              />
            ) : (
              <DescricaoCartao>Só o gestor responsável ou a diretoria editam o cadastro.</DescricaoCartao>
            )}
          </Cartao>
          <Cartao>
            <TituloCartao className="mb-4">Briefing</TituloCartao>
            <FormularioBriefing
              acao={salvarBriefing.bind(null, id)}
              valores={(briefing ?? {}) as Record<string, string | boolean | string[] | null>}
              podeEditar={gere || perfil.papel === "cs"}
            />
          </Cartao>
          <Cartao>
            <TituloCartao>Conta de anúncio</TituloCartao>
            {contas.length ? (
              <ul className="mt-2 space-y-1 text-sm text-zinc-300">
                {contas.map((c) => (
                  <li key={c.id}>
                    {c.ad_account_id} · página {c.page_id ?? "—"} · Instagram {c.instagram_user_id ?? "—"}
                  </li>
                ))}
              </ul>
            ) : (
              <DescricaoCartao className="mt-1">
                Ainda sem conta vinculada. O vínculo escolhendo da lista da Meta entra assim que o token do usuário do
                sistema estiver configurado.
              </DescricaoCartao>
            )}
          </Cartao>
        </div>
      )}
    </>
  );
}

async function AbaVisao({ id, semConta }: { id: string; semConta: boolean }) {
  const m = await metricasDoCliente(id);
  return (
    <div className="space-y-4">
      {semConta && (
        <Cartao className="border-amber-500/30">
          <DescricaoCartao>
            Este cliente ainda não tem conta de anúncio vinculada, então não há números para mostrar.
          </DescricaoCartao>
        </Cartao>
      )}
      <div className="grid gap-4 md:grid-cols-3">
        <Numeros titulo="Hoje" t={m.hoje} />
        <Numeros titulo="Últimos 7 dias" t={m.seteDias} />
        <Numeros titulo="Mês" t={m.mes} />
      </div>
      <Cartao>
        <TituloCartao className="mb-3">Últimos 30 dias</TituloCartao>
        <Grafico30Dias serie={m.serie30} />
      </Cartao>
      <Cartao>
        <TituloCartao className="mb-3">Anúncios hoje</TituloCartao>
        {m.anunciosHoje.length ? (
          <ul className="divide-y divide-white/5 text-sm">
            {m.anunciosHoje.map((a) => (
              <li key={a.objeto_id} className="flex justify-between gap-3 py-2">
                <span className="text-zinc-200">{nomeAmigavelAnuncio(a.objeto_nome)}</span>
                <span className="text-zinc-400 tabular-nums">
                  {formatarBRL(Number(a.investimento))} · {a.leads} leads
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <DescricaoCartao>Sem dados de anúncios hoje.</DescricaoCartao>
        )}
      </Cartao>
    </div>
  );
}

async function AbaHistorico({ id, podeAnotar }: { id: string; podeAnotar: boolean }) {
  const itens = await historicoDoCliente(id);
  return (
    <div className="space-y-4">
      {podeAnotar && (
        <Cartao>
          <TituloCartao className="mb-3">Nota do dia</TituloCartao>
          <FormularioNota acao={adicionarNota.bind(null, id)} />
        </Cartao>
      )}
      <Cartao>
        <TituloCartao className="mb-3">Linha do tempo</TituloCartao>
        {itens.length ? (
          <ol className="border-ouro-500/20 space-y-3 border-l pl-4">
            {itens.map((i) => (
              <li key={i.id} className="relative">
                <span
                  className={cn(
                    "absolute top-1.5 -left-[21px] size-2.5 rounded-full",
                    i.tipo === "nota" ? "bg-ouro-400" : "bg-zinc-500",
                  )}
                />
                <div className="text-xs text-zinc-500">
                  {formatarDataHora(i.quando)} · {i.tipo === "nota" ? "Nota do gestor" : "Alteração na conta"}
                </div>
                <div className="text-sm text-zinc-200">{i.texto}</div>
                {i.detalhe && <div className="text-xs text-zinc-500">{i.detalhe}</div>}
              </li>
            ))}
          </ol>
        ) : (
          <DescricaoCartao>Nada registrado ainda.</DescricaoCartao>
        )}
      </Cartao>
    </div>
  );
}

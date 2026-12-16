import Link from "next/link";
import { CabecalhoPagina } from "@/components/app/cabecalho";
import { Selo } from "@/components/ui/badge";
import { variantesBotao } from "@/components/ui/button";
import { Cartao, DescricaoCartao, TituloCartao } from "@/components/ui/card";
import { exigirPerfil } from "@/lib/auth";
import { dataNoFuso, diaDaSemana } from "@/lib/domain/agenda";
import { criarClienteServidor } from "@/lib/supabase/server";

const DIA_MS = 86_400_000;

export default async function Inicio() {
  const perfil = await exigirPerfil(["admin", "gestor_trafego", "cs"]);
  const supabase = await criarClienteServidor();
  const agora = new Date();
  const hoje = dataNoFuso(agora);

  const [clientes, alertas, resumos, criativos, slas] = await Promise.all([
    supabase.from("clientes").select("id, nome_fantasia, status, data_inicio, criado_em"),
    supabase.from("notificacoes").select("severidade").eq("resolvida", false),
    supabase
      .from("mensagens_cliente")
      .select("id", { count: "exact", head: true })
      .eq("tipo", "resumo_diario")
      .eq("data_ref", hoje)
      .eq("status", "rascunho"),
    supabase.from("criativos").select("id", { count: "exact", head: true }).eq("status", "em_revisao"),
    supabase.from("configuracoes").select("valor").eq("chave", "slas").maybeSingle(),
  ]);

  const lista = clientes.data ?? [];
  const porStatus = (s: string) => lista.filter((c) => c.status === s).length;
  const porSeveridade = (s: string) => (alertas.data ?? []).filter((a) => a.severidade === s).length;
  const maxDias = (slas.data?.valor as { onboarding_max_dias?: number } | null)?.onboarding_max_dias ?? 10;
  const onboardings = lista
    .filter((c) => c.status === "onboarding")
    .map((c) => {
      const dias = Math.floor((agora.getTime() - new Date(c.data_inicio ?? c.criado_em).getTime()) / DIA_MS);
      return { ...c, restantes: maxDias - dias };
    })
    .sort((a, b) => a.restantes - b.restantes);
  const dia = diaDaSemana(agora);
  const tarefas = [
    { feito: false, rotulo: "Relatório semanal até segunda, 12h", destaque: dia === 1 },
    { feito: false, rotulo: "Feedback interno até sexta, 17h", destaque: dia === 5 },
  ];
  const podeAprovar = perfil.papel !== "cs";

  return (
    <>
      <CabecalhoPagina
        titulo={`Olá, ${perfil.nome.split(" ")[0]}`}
        descricao="O que precisa da sua atenção hoje."
        acoes={
          podeAprovar && (resumos.count ?? 0) > 0 ? (
            <Link href="/resumos" className={variantesBotao({})}>
              Aprovar resumos ({resumos.count})
            </Link>
          ) : undefined
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/notificacoes">
          <Cartao className="hover:border-ouro-500/40 h-full transition">
            <DescricaoCartao>Alertas abertos</DescricaoCartao>
            <div className="mt-3 flex flex-wrap gap-2">
              <Selo cor="vermelho">{porSeveridade("critica")} críticos</Selo>
              <Selo cor="amarelo">{porSeveridade("alta")} altos</Selo>
              <Selo>{porSeveridade("media")} médios</Selo>
            </div>
          </Cartao>
        </Link>
        <Link href="/resumos">
          <Cartao className="hover:border-ouro-500/40 h-full transition">
            <DescricaoCartao>Resumos para aprovar hoje</DescricaoCartao>
            <div className="font-titulo text-ouro-100 mt-2 text-4xl">{resumos.count ?? 0}</div>
          </Cartao>
        </Link>
        <Link href="/criativos">
          <Cartao className="hover:border-ouro-500/40 h-full transition">
            <DescricaoCartao>Criativos aguardando avaliação</DescricaoCartao>
            <div className="font-titulo text-ouro-100 mt-2 text-4xl">{criativos.count ?? 0}</div>
          </Cartao>
        </Link>
        <Link href="/clientes">
          <Cartao className="hover:border-ouro-500/40 h-full transition">
            <DescricaoCartao>Clientes</DescricaoCartao>
            <div className="font-titulo text-ouro-100 mt-2 text-4xl">{porStatus("ativo")}</div>
            <div className="mt-1 text-xs text-zinc-500">
              ativos · {porStatus("onboarding")} em onboarding · {porStatus("pausado")} pausados
            </div>
          </Cartao>
        </Link>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Cartao>
          <TituloCartao className="mb-3">Onboardings em andamento</TituloCartao>
          {onboardings.length ? (
            <ul className="divide-y divide-white/5 text-sm">
              {onboardings.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-3 py-2">
                  <Link href={`/clientes/${o.id}`} className="hover:text-ouro-200 text-zinc-200">
                    {o.nome_fantasia}
                  </Link>
                  <Selo cor={o.restantes < 0 ? "vermelho" : o.restantes <= 3 ? "amarelo" : "verde"}>
                    {o.restantes < 0 ? `${-o.restantes} dia(s) atrasado` : `${o.restantes} dia(s) restantes`}
                  </Selo>
                </li>
              ))}
            </ul>
          ) : (
            <DescricaoCartao>Nenhum cliente em onboarding.</DescricaoCartao>
          )}
        </Cartao>
        <Cartao>
          <TituloCartao className="mb-3">Tarefas da semana</TituloCartao>
          <ul className="space-y-2 text-sm">
            {tarefas.map((t) => (
              <li key={t.rotulo} className="flex items-center gap-2">
                <span className={t.destaque ? "text-ouro-200" : "text-zinc-400"}>{t.destaque ? "●" : "○"}</span>
                <span className={t.destaque ? "text-zinc-100" : "text-zinc-400"}>{t.rotulo}</span>
                {t.destaque && <Selo cor="ouro">hoje</Selo>}
              </li>
            ))}
          </ul>
          <DescricaoCartao className="mt-3">
            Os rascunhos do relatório de segunda e do feedback de sexta entram na Fase 3.
          </DescricaoCartao>
        </Cartao>
      </div>
    </>
  );
}

import "server-only";
import { subDays } from "date-fns";
import { dataNoFuso } from "@/lib/domain/agenda";
import { calcularCpl, arredondar } from "@/lib/domain/metricas";
import { semaforo } from "@/lib/domain/cliente";
import { criarClienteServidor } from "@/lib/supabase/server";

/** Leituras usadas pelas telas. Sempre com o cliente RLS: cada papel só vê o que pode. */

type LinhaConta = { cliente_id: string; data: string; investimento: number; leads: number };

function totais(linhas: LinhaConta[]) {
  const investimento = arredondar(linhas.reduce((s, l) => s + Number(l.investimento), 0));
  const leads = linhas.reduce((s, l) => s + l.leads, 0);
  return { investimento, leads, cpl: calcularCpl(investimento, leads) };
}

export async function listarClientes(filtros: { gestor?: string; status?: string } = {}) {
  const supabase = await criarClienteServidor();
  let q = supabase
    .from("clientes")
    .select(
      "id, nome_fantasia, codigo, status, cidade, uf, cpl_alvo_brl, gestor_trafego_id, perfis:gestor_trafego_id(nome)",
    )
    .order("nome_fantasia");
  if (filtros.gestor) q = q.eq("gestor_trafego_id", filtros.gestor);
  if (filtros.status) q = q.eq("status", filtros.status);
  const { data: clientes, error } = await q;
  if (error) throw new Error(error.message);

  const hoje = dataNoFuso(new Date());
  const seteDias = dataNoFuso(subDays(new Date(), 6));
  const ids = (clientes ?? []).map((c) => c.id);
  const [{ data: metricas }, { data: resumos }] = await Promise.all([
    ids.length
      ? supabase
          .from("metricas")
          .select("cliente_id, data, investimento, leads")
          .eq("nivel", "conta")
          .gte("data", seteDias)
          .in("cliente_id", ids)
      : Promise.resolve({ data: [] as LinhaConta[] }),
    ids.length
      ? supabase
          .from("mensagens_cliente")
          .select("cliente_id, enviado_em")
          .eq("tipo", "resumo_diario")
          .in("status", ["enviado", "enviado_manual"])
          .in("cliente_id", ids)
          .order("enviado_em", { ascending: false })
      : Promise.resolve({ data: [] as { cliente_id: string; enviado_em: string | null }[] }),
  ]);

  return (clientes ?? []).map((c) => {
    const doCliente = ((metricas ?? []) as LinhaConta[]).filter((m) => m.cliente_id === c.id);
    const t7 = totais(doCliente);
    const tHoje = totais(doCliente.filter((m) => m.data === hoje));
    const ultimoResumo = (resumos ?? []).find((r) => r.cliente_id === c.id)?.enviado_em ?? null;
    return {
      ...c,
      gestorNome: (c.perfis as unknown as { nome: string } | null)?.nome ?? null,
      hoje: tHoje,
      seteDias: t7,
      cor: semaforo(t7.cpl, c.cpl_alvo_brl, t7.leads, t7.investimento),
      ultimoResumo,
    };
  });
}

export async function obterCliente(id: string) {
  const supabase = await criarClienteServidor();
  const [{ data: cliente }, { data: briefing }, { data: contas }] = await Promise.all([
    supabase.from("clientes").select("*").eq("id", id).maybeSingle(),
    supabase.from("briefings_cliente").select("*").eq("cliente_id", id).maybeSingle(),
    supabase.from("contas_meta").select("*").eq("cliente_id", id),
  ]);
  return cliente ? { cliente, briefing, contas: contas ?? [] } : null;
}

export async function metricasDoCliente(id: string) {
  const supabase = await criarClienteServidor();
  const hoje = dataNoFuso(new Date());
  const inicioMes = `${hoje.slice(0, 7)}-01`;
  const trintaDias = dataNoFuso(subDays(new Date(), 29));
  const desde = inicioMes < trintaDias ? inicioMes : trintaDias;
  const { data } = await supabase
    .from("metricas")
    .select("data, nivel, objeto_id, objeto_nome, investimento, leads, cpl, frequencia")
    .eq("cliente_id", id)
    .gte("data", desde)
    .order("data");
  const conta = (data ?? []).filter((m) => m.nivel === "conta") as unknown as LinhaConta[];
  const seteDias = dataNoFuso(subDays(new Date(), 6));
  return {
    hoje: totais(conta.filter((m) => m.data === hoje)),
    seteDias: totais(conta.filter((m) => m.data >= seteDias)),
    mes: totais(conta.filter((m) => m.data >= inicioMes)),
    serie30: conta
      .filter((m) => m.data >= trintaDias)
      .map((m) => ({
        data: m.data,
        investimento: Number(m.investimento),
        leads: m.leads,
        cpl: calcularCpl(Number(m.investimento), m.leads),
      })),
    anunciosHoje: (data ?? []).filter((m) => m.nivel === "ad" && m.data === hoje),
  };
}

export async function historicoDoCliente(id: string) {
  const supabase = await criarClienteServidor();
  const [{ data: alteracoes }, { data: notas }] = await Promise.all([
    supabase
      .from("alteracoes_conta")
      .select("id, event_time, event_type, descricao_cliente, descricao_original, ator, objeto_nome")
      .eq("cliente_id", id)
      .order("event_time", { ascending: false })
      .limit(200),
    supabase
      .from("notas_gestor")
      .select("id, data, texto, criado_em, perfis:autor_id(nome)")
      .eq("cliente_id", id)
      .order("criado_em", { ascending: false })
      .limit(100),
  ]);
  const itens = [
    ...(alteracoes ?? []).map((a) => ({
      id: `a-${a.id}`,
      quando: a.event_time,
      tipo: "alteracao" as const,
      texto: a.descricao_cliente ?? a.descricao_original ?? a.event_type,
      detalhe: [a.objeto_nome, a.ator].filter(Boolean).join(" · "),
    })),
    ...(notas ?? []).map((n) => ({
      id: `n-${n.id}`,
      quando: n.criado_em,
      tipo: "nota" as const,
      texto: n.texto,
      detalhe: (n.perfis as unknown as { nome: string } | null)?.nome ?? "",
    })),
  ];
  return itens.sort((a, b) => (a.quando < b.quando ? 1 : -1));
}

export async function listarEquipe() {
  const supabase = await criarClienteServidor();
  const { data } = await supabase.from("perfis").select("id, nome, papel").eq("ativo", true).order("nome");
  return data ?? [];
}

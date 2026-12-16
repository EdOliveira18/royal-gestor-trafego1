import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fromZonedTime } from "date-fns-tz";
import { subDays } from "date-fns";
import { avaliarAlertas, LIMITES_PADRAO, reconciliar, type Alerta, type LimitesAlertas } from "@/lib/domain/alertas";
import { dataNoFuso, horaNoFuso } from "@/lib/domain/agenda";
import { frasesDoDia } from "@/lib/domain/historico";
import { calcularCpl, nomeAmigavelAnuncio, arredondar } from "@/lib/domain/metricas";
import { anuncioComProblema, deveriaRodar, eventoDaAtividade, linhaDeMetrica } from "@/lib/domain/sincronizacao";
import { criarClienteMeta, type ClienteMeta } from "@/lib/integrations/meta/cliente";
import { redigirTexto } from "@/lib/segredos";

const TIPOS_ALERTA_CONTA = [
  "conta_problema",
  "anuncio_problema",
  "sem_gasto",
  "sem_leads",
  "cpl_alto",
  "frequencia_alta",
  "saldo_baixo",
  "onboarding_atrasado",
  "reuniao_mensal",
];

export function clienteMetaDoAmbiente(): ClienteMeta {
  const token = process.env.META_SYSTEM_USER_TOKEN;
  if (!token) throw new Error("META_SYSTEM_USER_TOKEN não configurado.");
  return criarClienteMeta({ token, versao: process.env.META_GRAPH_VERSION || "v27.0" });
}

async function registrarSaude(db: SupabaseClient, ok: boolean, detalhe?: string) {
  const { data } = await db.from("configuracoes").select("valor").eq("chave", "saude.meta").maybeSingle();
  const atual = (data?.valor as Record<string, unknown>) ?? {};
  const agora = new Date().toISOString();
  await db.from("configuracoes").upsert(
    {
      chave: "saude.meta",
      valor: ok ? { ...atual, ultimo_sucesso: agora } : { ...atual, ultimo_erro: agora, erro: detalhe },
      descricao: "Saúde da integração com a Meta (gravado pelo sistema)",
    },
    { onConflict: "chave" },
  );
}

/**
 * Sincroniza UMA conta de anúncio de um cliente: status, anúncios, métricas de hoje e de ontem,
 * histórico do dia e alertas. Só leitura na Meta.
 */
export async function sincronizarConta(
  db: SupabaseClient,
  meta: ClienteMeta,
  conta: { cliente_id: string; ad_account_id: string },
  agora = new Date(),
) {
  const { data: cliente } = await db
    .from("clientes")
    .select(
      "id, nome_fantasia, codigo, status, cpl_alvo_brl, verba_diaria_brl, gestor_trafego_id, cs_id, data_inicio, criado_em",
    )
    .eq("id", conta.cliente_id)
    .single();
  if (!cliente) return { ignorado: true };

  const info = await meta.obterConta(conta.ad_account_id);
  const fuso = info.timezone_name;
  const hoje = dataNoFuso(agora, fuso);
  const ontem = dataNoFuso(subDays(agora, 1), fuso);

  const [anuncios, contaPorDia, adsHoje, seteDias, atividades] = await Promise.all([
    meta.listarAnuncios(conta.ad_account_id),
    meta.insights(conta.ad_account_id, "account", { desde: ontem, ate: hoje }, true),
    meta.insights(conta.ad_account_id, "ad", { preset: "today" }),
    meta.insights(conta.ad_account_id, "account", { preset: "last_7d" }),
    meta.atividades(
      conta.ad_account_id,
      Math.floor(fromZonedTime(`${hoje}T00:00:00`, fuso).getTime() / 1000),
      Math.floor(agora.getTime() / 1000),
    ),
  ]);

  // Métricas
  const linhas = [
    ...contaPorDia.map((i) => linhaDeMetrica(cliente.id, "conta", i, conta.ad_account_id)),
    ...adsHoje.map((i) => linhaDeMetrica(cliente.id, "ad", i, conta.ad_account_id)),
  ];
  if (linhas.length) {
    const { error } = await db.from("metricas").upsert(linhas, { onConflict: "cliente_id,data,nivel,objeto_id" });
    if (error) throw new Error(`metricas: ${error.message}`);
  }

  // Histórico do dia, já traduzido
  const nome = (n: string | null | undefined) => nomeAmigavelAnuncio(n, cliente.codigo);
  const alteracoes = atividades.map((a) => {
    const ev = eventoDaAtividade(a);
    const frase = frasesDoDia([ev], nome).frases[0]?.texto ?? null;
    return {
      cliente_id: cliente.id,
      event_time: new Date(a.event_time).toISOString(),
      event_type: a.event_type,
      descricao_original: a.translated_event_type ?? a.event_type,
      descricao_cliente: frase,
      ator: a.actor_name ?? null,
      objeto_id: a.object_id ?? "",
      objeto_tipo: a.object_type ?? null,
      objeto_nome: a.object_name ?? null,
      extra: ev.extraBruto,
    };
  });
  if (alteracoes.length) {
    const { error } = await db
      .from("alteracoes_conta")
      .upsert(alteracoes, { onConflict: "cliente_id,event_time,event_type,objeto_id" });
    if (error) throw new Error(`alteracoes: ${error.message}`);
  }

  await db
    .from("contas_meta")
    .update({
      moeda: info.currency,
      fuso,
      status_acesso: {
        account_status: info.account_status,
        disable_reason: info.disable_reason ?? null,
        is_prepay_account: info.is_prepay_account ?? null,
      },
      verificado_em: agora.toISOString(),
    })
    .eq("cliente_id", cliente.id)
    .eq("ad_account_id", conta.ad_account_id);

  // Alertas
  const lin = (d: string) => linhas.find((l) => l.nivel === "conta" && l.data === d);
  const hojeL = lin(hoje);
  const ontemL = lin(ontem);
  const s7 = seteDias[0];
  const leads7 = s7 ? linhaDeMetrica(cliente.id, "conta", s7, conta.ad_account_id).leads : 0;
  const { data: limitesCfg } = await db
    .from("configuracoes")
    .select("valor")
    .eq("chave", "limites_alertas")
    .maybeSingle();
  const { data: slas } = await db.from("configuracoes").select("valor").eq("chave", "slas").maybeSingle();
  const limites: LimitesAlertas = {
    ...LIMITES_PADRAO,
    ...((limitesCfg?.valor as Partial<LimitesAlertas>) ?? {}),
    onboarding_max_dias:
      (slas?.valor as { onboarding_max_dias?: number })?.onboarding_max_dias ?? LIMITES_PADRAO.onboarding_max_dias,
  };
  const inicio = new Date(cliente.data_inicio ?? cliente.criado_em);
  const alertas = avaliarAlertas(
    {
      clienteId: cliente.id,
      nome: cliente.nome_fantasia,
      status: cliente.status,
      dataRef: hoje,
      horaAtual: horaNoFuso(agora, fuso),
      conta: { id: conta.ad_account_id, account_status: info.account_status, disable_reason: info.disable_reason },
      anuncios: anuncios.map((a) => ({
        id: a.id,
        nome: nome(a.name),
        effective_status: a.effective_status,
        temProblema: anuncioComProblema(a),
      })),
      deveriaRodar: deveriaRodar(anuncios),
      gastoHoje: hojeL?.investimento ?? 0,
      leads48h: (hojeL?.leads ?? 0) + (ontemL?.leads ?? 0),
      gasto48h: arredondar((hojeL?.investimento ?? 0) + (ontemL?.investimento ?? 0)),
      cplOntem: ontemL?.cpl ?? null,
      cplAlvo: cliente.cpl_alvo_brl,
      cplMedia7d: s7 ? calcularCpl(s7.spend, leads7) : null,
      frequencia7d: s7?.frequency ?? null,
      saldoDisponivel: null, // sem campo confiável na Meta (ver DECISOES)
      verbaDiaria: cliente.verba_diaria_brl,
      diasEmOnboarding: Math.floor((agora.getTime() - inicio.getTime()) / 86_400_000),
    },
    limites,
  );
  await aplicarAlertas(db, cliente, alertas);
  return { metricas: linhas.length, alteracoes: alteracoes.length, alertas: alertas.length };
}

async function aplicarAlertas(
  db: SupabaseClient,
  cliente: { id: string; gestor_trafego_id: string | null; cs_id: string | null },
  alertas: Alerta[],
) {
  const { data: admins } = await db.from("perfis").select("id").eq("papel", "admin").eq("ativo", true);
  const { data: abertos } = await db
    .from("notificacoes")
    .select("chave_dedupe")
    .eq("cliente_id", cliente.id)
    .eq("resolvida", false)
    .in("tipo", TIPOS_ALERTA_CONTA)
    .not("chave_dedupe", "is", null);
  const { abrir, resolver } = reconciliar(
    alertas,
    (abertos ?? []).map((a) => ({ chave: a.chave_dedupe as string })),
  );

  const linhas = abrir.flatMap((a) => {
    const usuarios = new Set<string>();
    if (a.destinatarios.includes("gestor") && cliente.gestor_trafego_id) usuarios.add(cliente.gestor_trafego_id);
    if (a.destinatarios.includes("cs") && cliente.cs_id) usuarios.add(cliente.cs_id);
    if (a.destinatarios.includes("admin")) (admins ?? []).forEach((x) => usuarios.add(x.id));
    return [...usuarios].map((usuario_id) => ({
      usuario_id,
      cliente_id: cliente.id,
      tipo: a.tipo,
      severidade: a.severidade,
      titulo: a.titulo,
      mensagem: a.mensagem,
      link: `/clientes/${cliente.id}`,
      chave_dedupe: a.chave,
    }));
  });
  if (linhas.length)
    await db.from("notificacoes").upsert(linhas, { onConflict: "usuario_id,chave_dedupe", ignoreDuplicates: true });
  if (resolver.length)
    await db.from("notificacoes").update({ resolvida: true }).eq("cliente_id", cliente.id).in("chave_dedupe", resolver);
}

/** Sincroniza todas as contas vinculadas de clientes em onboarding ou ativos. Um erro não para as outras. */
export async function sincronizarTodas(db: SupabaseClient, agora = new Date()) {
  const meta = clienteMetaDoAmbiente();
  const { data: contas } = await db
    .from("contas_meta")
    .select("cliente_id, ad_account_id, clientes!inner(status)")
    .in("clientes.status", ["onboarding", "ativo"]);
  const resultado = { contas: 0, erros: [] as string[] };
  for (const c of contas ?? []) {
    try {
      await sincronizarConta(db, meta, c, agora);
      resultado.contas++;
    } catch (e) {
      resultado.erros.push(redigirTexto(`${c.ad_account_id}: ${(e as Error).message}`));
    }
  }
  await registrarSaude(db, resultado.erros.length === 0, resultado.erros[0]);
  return resultado;
}

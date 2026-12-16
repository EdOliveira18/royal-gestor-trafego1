import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fromZonedTime } from "date-fns-tz";
import { dataNoFuso, ehDiaDeResumo, horaNoFuso } from "@/lib/domain/agenda";
import { frasesDoDia } from "@/lib/domain/historico";
import { calcularCpl, melhorAnuncio, nomeAmigavelAnuncio, arredondar, type LinhaMetrica } from "@/lib/domain/metricas";
import { textoCompacto, textoWhatsapp, type DadosResumo } from "@/lib/domain/resumo";
import { FUSO_PADRAO } from "@/lib/formato";
import { gerarEstruturado, iaDisponivel } from "@/lib/integrations/anthropic/cliente";
import { entradaResumo, promptSistemaResumo, SaidaIaResumo, validarTextoIa } from "@/lib/ia/resumo";

/**
 * Gera os rascunhos do resumo diário (seção 13.4, passo 1). Roda com a service role.
 * Números saem só do banco (tabela metricas), nunca da IA.
 * Não sobrescreve resumo já aprovado, enviado ou descartado.
 */
export async function gerarRascunhosDoDia(
  db: SupabaseClient,
  agora = new Date(),
  filtro: { clienteId?: string; gestorId?: string } = {},
) {
  const apenasCliente = filtro.clienteId;
  let q = db
    .from("clientes")
    .select("id, nome_fantasia, codigo, dias_resumo, gestor_trafego_id, contas_meta(fuso)")
    .eq("status", "ativo");
  if (apenasCliente) q = q.eq("id", apenasCliente);
  if (filtro.gestorId) q = q.eq("gestor_trafego_id", filtro.gestorId);
  const { data: clientes, error } = await q;
  if (error) throw new Error(`clientes: ${error.message}`);

  const gerados: string[] = [];
  const porGestor = new Map<string, number>();
  for (const c of clientes ?? []) {
    if (!apenasCliente && !ehDiaDeResumo(agora, c.dias_resumo as number[] | null)) continue;
    const fuso = (c.contas_meta as unknown as { fuso: string | null }[] | null)?.[0]?.fuso || FUSO_PADRAO;
    const dataRef = dataNoFuso(agora, fuso);
    const inicioDoDia = fromZonedTime(`${dataRef}T00:00:00`, fuso).toISOString();

    const { data: existente } = await db
      .from("mensagens_cliente")
      .select("id, status")
      .eq("cliente_id", c.id)
      .eq("tipo", "resumo_diario")
      .eq("data_ref", dataRef)
      .maybeSingle();
    if (existente && existente.status !== "rascunho") continue;

    const [{ data: metricas }, { data: alteracoes }, { data: notas }] = await Promise.all([
      db
        .from("metricas")
        .select("nivel, objeto_id, objeto_nome, investimento, impressoes, alcance, cliques, leads")
        .eq("cliente_id", c.id)
        .eq("data", dataRef),
      db
        .from("alteracoes_conta")
        .select("event_type, objeto_tipo, objeto_nome, ator, extra")
        .eq("cliente_id", c.id)
        .gte("event_time", inicioDoDia),
      db.from("notas_gestor").select("texto").eq("cliente_id", c.id).eq("data", dataRef).order("criado_em"),
    ]);

    const conta = (metricas ?? []).find((m) => m.nivel === "conta");
    const anuncios: LinhaMetrica[] = (metricas ?? [])
      .filter((m) => m.nivel === "ad")
      .map((m) => ({ ...m, investimento: Number(m.investimento) }) as LinhaMetrica);
    const investimento = arredondar(Number(conta?.investimento ?? anuncios.reduce((s, a) => s + a.investimento, 0)));
    const leads = conta?.leads ?? anuncios.reduce((s, a) => s + a.leads, 0);
    const melhor = melhorAnuncio(anuncios);
    const nome = (n: string | null | undefined) => nomeAmigavelAnuncio(n, c.codigo);
    const { frases, semTraducao } = frasesDoDia(
      (alteracoes ?? []).map((a) => ({ ...a, extra: a.extra as Record<string, unknown> | null })),
      nome,
    );

    const dados: DadosResumo = {
      nomeFantasia: c.nome_fantasia,
      dataRef,
      horaGeracao: horaNoFuso(agora, fuso),
      feitos: frases,
      notaGestor: (notas ?? []).map((n) => n.texto).join(" ") || null,
      investimento,
      leads,
      cpl: calcularCpl(investimento, leads),
      melhorAnuncio: melhor ? nome(melhor.objeto_nome) : null,
    };
    // IA opcional: só frases (nunca números). Falhou ou inventou número 2 vezes: fica o template.
    if (iaDisponivel()) {
      try {
        const ia = await gerarEstruturado({
          tipo: "resumo",
          sistema: promptSistemaResumo(),
          entrada: entradaResumo(dados, semTraducao),
          esquema: SaidaIaResumo,
          validar: (s) => validarTextoIa(s, dados),
          maxTokens: 600,
          registro: { db, clienteId: c.id, resumoEntrada: { dataRef, eventosSemTraducao: semTraducao.length } },
        });
        dados.feitos = [...dados.feitos, ...ia.feitos_extra.map((texto) => ({ emoji: "🛠️", texto }))];
        dados.proximoPasso = ia.proximo_passo;
      } catch {
        // segue com o template
      }
    }
    const registro = {
      cliente_id: c.id,
      tipo: "resumo_diario",
      data_ref: dataRef,
      dados,
      texto_whatsapp: textoWhatsapp(dados),
      texto_compacto: textoCompacto(dados),
      status: "rascunho",
    };
    const { error: e2 } = await db
      .from("mensagens_cliente")
      .upsert(registro, { onConflict: "cliente_id,tipo,data_ref" });
    if (e2) throw new Error(`mensagem ${c.codigo}: ${e2.message}`);
    gerados.push(c.id);
    if (c.gestor_trafego_id) porGestor.set(c.gestor_trafego_id, (porGestor.get(c.gestor_trafego_id) ?? 0) + 1);
  }

  // Notifica cada gestor ("12 resumos para aprovar")
  const hoje = dataNoFuso(agora);
  for (const [gestor, n] of porGestor) {
    await db.from("notificacoes").upsert(
      {
        usuario_id: gestor,
        tipo: "resumos_para_aprovar",
        severidade: "info",
        titulo: `${n} resumo(s) para aprovar`,
        mensagem: "Os rascunhos do resumo diário estão prontos.",
        link: "/resumos",
        chave_dedupe: `resumos_para_aprovar:${hoje}`,
      },
      { onConflict: "usuario_id,chave_dedupe" },
    );
  }
  return { gerados: gerados.length };
}

/**
 * 18h30 (e a cada 15 min até 20h30): aprova sozinho o rascunho de quem tem envio automático
 * (se o gestor não editou nem bloqueou) e coloca na fila tudo que está aprovado.
 */
export async function filaDeEnvioDoDia(db: SupabaseClient, agora = new Date()) {
  const hoje = dataNoFuso(agora);
  const { data: rascunhos } = await db
    .from("mensagens_cliente")
    .select("id, clientes!inner(envio_resumo_automatico)")
    .eq("tipo", "resumo_diario")
    .eq("data_ref", hoje)
    .eq("status", "rascunho")
    .eq("clientes.envio_resumo_automatico", true);
  const automaticos = (rascunhos ?? []).map((r) => r.id);
  if (automaticos.length) await db.from("mensagens_cliente").update({ status: "aprovado" }).in("id", automaticos);

  const { data: aprovadas } = await db
    .from("mensagens_cliente")
    .select("id")
    .eq("tipo", "resumo_diario")
    .eq("data_ref", hoje)
    .eq("status", "aprovado");
  for (const m of aprovadas ?? []) {
    await db.rpc("enfileirar_job", {
      p_tipo: "ghl.enviar_mensagem",
      p_payload: { mensagemId: m.id },
      p_chave: `enviar:${m.id}`,
      p_max_tentativas: 3,
      p_executar_em: agora.toISOString(),
    });
  }
  return { automaticos: automaticos.length, enfileiradas: aprovadas?.length ?? 0 };
}

/** 20h: resumos ainda pendentes geram alerta para o gestor e para o admin (seção 13.4, passo 4). */
export async function alertarPendentes(db: SupabaseClient, agora = new Date()) {
  const hoje = dataNoFuso(agora);
  const { data: pendentes } = await db
    .from("mensagens_cliente")
    .select("cliente_id, clientes(nome_fantasia, gestor_trafego_id)")
    .eq("tipo", "resumo_diario")
    .eq("data_ref", hoje)
    .eq("status", "rascunho");
  if (!pendentes?.length) return { pendentes: 0 };
  const { data: admins } = await db.from("perfis").select("id").eq("papel", "admin").eq("ativo", true);
  const porGestor = new Map<string, string[]>();
  for (const p of pendentes) {
    const c = p.clientes as unknown as { nome_fantasia: string; gestor_trafego_id: string | null };
    if (c.gestor_trafego_id)
      porGestor.set(c.gestor_trafego_id, [...(porGestor.get(c.gestor_trafego_id) ?? []), c.nome_fantasia]);
  }
  const linhas = [
    ...[...porGestor].map(([usuario_id, nomes]) => ({ usuario_id, nomes })),
    ...(admins ?? []).map((a) => ({
      usuario_id: a.id,
      nomes: pendentes.map((p) => (p.clientes as unknown as { nome_fantasia: string }).nome_fantasia),
    })),
  ];
  const vistos = new Set<string>();
  for (const l of linhas) {
    if (vistos.has(l.usuario_id)) continue;
    vistos.add(l.usuario_id);
    await db.from("notificacoes").upsert(
      {
        usuario_id: l.usuario_id,
        tipo: "resumos_pendentes",
        severidade: "media",
        titulo: `${l.nomes.length} resumo(s) ainda sem aprovação`,
        mensagem: `Depois das 20h30 eles não são mais enviados: ${l.nomes.join(", ")}.`,
        link: "/resumos",
        chave_dedupe: `resumos_pendentes:${hoje}`,
      },
      { onConflict: "usuario_id,chave_dedupe" },
    );
  }
  return { pendentes: pendentes.length };
}

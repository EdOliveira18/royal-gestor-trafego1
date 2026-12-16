import { calcularCpl, contarLeads, arredondar, type Destino } from "./metricas";
import type { EventoConta } from "./historico";

/** Conversões puras dos dados da Meta para as tabelas do sistema (seção 8.1.3). */

export type InsightBruto = {
  date_start: string;
  ad_id?: string;
  ad_name?: string;
  account_id?: string;
  spend: number;
  impressions: number;
  reach: number;
  frequency?: number;
  clicks: number;
  ctr?: number;
  cpc?: number;
  cpm?: number;
  actions?: { action_type: string; value: string | number }[];
};

export function linhaDeMetrica(
  clienteId: string,
  nivel: "conta" | "ad",
  i: InsightBruto,
  contaId: string,
  destino: Destino = "FORMULARIO_INSTANTANEO",
) {
  const leads = contarLeads(i.actions, destino);
  const investimento = arredondar(i.spend);
  return {
    cliente_id: clienteId,
    data: i.date_start,
    nivel,
    objeto_id: nivel === "conta" ? contaId : (i.ad_id ?? "desconhecido"),
    objeto_nome: nivel === "conta" ? null : (i.ad_name ?? null),
    investimento,
    impressoes: Math.round(i.impressions),
    alcance: Math.round(i.reach),
    frequencia: i.frequency ?? null,
    cliques: Math.round(i.clicks),
    ctr: i.ctr ?? null,
    cpc: i.cpc ?? null,
    cpm: i.cpm ?? null,
    leads,
    cpl: calcularCpl(investimento, leads),
    // "bruto" guarda só as ações (sem dados pessoais) para conferência
    bruto: { actions: i.actions ?? [] },
  };
}

export type AtividadeBruta = {
  event_time: string;
  event_type: string;
  translated_event_type?: string;
  actor_name?: string;
  object_id?: string;
  object_name?: string;
  object_type?: string;
  extra_data?: string;
};

export function eventoDaAtividade(a: AtividadeBruta): EventoConta & { extraBruto: Record<string, unknown> | null } {
  let extra: Record<string, unknown> | null = null;
  try {
    const v: unknown = a.extra_data ? JSON.parse(a.extra_data) : null;
    extra = v && typeof v === "object" ? (v as Record<string, unknown>) : null;
  } catch {
    extra = null;
  }
  return {
    event_type: a.event_type,
    objeto_tipo: a.object_type,
    objeto_nome: a.object_name,
    ator: a.actor_name,
    extra,
    extraBruto: extra,
  };
}

/** A conta "deveria rodar" quando há anúncio ativo (para o alerta de gasto zero). */
export function deveriaRodar(anuncios: { effective_status: string }[]): boolean {
  return anuncios.some((a) => a.effective_status === "ACTIVE");
}

/** Anúncio com problema segundo a Meta (reprovado ou com issues_info). */
export function anuncioComProblema(a: { effective_status: string; issues_info?: unknown[] | null }): boolean {
  return (
    a.effective_status === "DISAPPROVED" || a.effective_status === "WITH_ISSUES" || (a.issues_info?.length ?? 0) > 0
  );
}

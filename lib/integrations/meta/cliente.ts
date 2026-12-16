import { z } from "zod";
import { redigirTexto } from "@/lib/segredos";
import { Anuncio, Atividade, ContaAnuncio, ContaResumo, ErroGraph, LinhaInsight, Paginado } from "./esquemas";

/**
 * Cliente de LEITURA da Marketing API (seção 8.1.3). Escrita fica para a Fase 2 e só via jobs.
 * Roda apenas no servidor: o token nunca sai daqui.
 */

export class ErroMeta extends Error {
  constructor(
    mensagem: string,
    public readonly codigo: number,
    public readonly limiteDeTaxa: boolean,
    public readonly tokenInvalido: boolean,
  ) {
    super(mensagem);
    this.name = "ErroMeta";
  }
}

/** Códigos de limite de taxa documentados pela Meta (app, usuário, conta de anúncio, BUC). */
const CODIGOS_LIMITE = new Set([4, 17, 32, 613, 80000, 80001, 80002, 80003, 80004, 80005, 80006, 80008, 80009, 80014]);

export type OpcoesCliente = {
  token: string;
  versao: string; // ex.: v27.0
  fetch?: typeof fetch;
  base?: string;
  maxPaginas?: number;
};

export type NivelInsight = "account" | "campaign" | "adset" | "ad";
export type Periodo = { preset: "today" | "yesterday" | "last_7d" | "this_month" } | { desde: string; ate: string };

const CAMPOS_CONTA =
  "name,account_id,account_status,disable_reason,currency,timezone_name,amount_spent,balance,spend_cap,is_prepay_account,funding_source_details";
const CAMPOS_INSIGHT_BASE = "spend,impressions,reach,frequency,clicks,ctr,cpc,cpm,actions,cost_per_action_type";

export function criarClienteMeta(opcoes: OpcoesCliente) {
  const base = opcoes.base ?? "https://graph.facebook.com";
  const f: typeof fetch = (...args) => (opcoes.fetch ?? globalThis.fetch)(...args);
  const maxPaginas = opcoes.maxPaginas ?? 20;

  async function get<T extends z.ZodType>(caminhoOuUrl: string, params: Record<string, string>, esquema: T) {
    const url = caminhoOuUrl.startsWith("http")
      ? new URL(caminhoOuUrl)
      : new URL(`${base}/${opcoes.versao}/${caminhoOuUrl.replace(/^\//, "")}`);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    url.searchParams.delete("access_token"); // o token vai no cabeçalho, nunca na URL
    const resposta = await f(url, { headers: { Authorization: `Bearer ${opcoes.token}` } });
    const corpo: unknown = await resposta.json().catch(() => ({}));
    if (!resposta.ok) {
      const erro = ErroGraph.safeParse(corpo);
      const codigo = erro.success ? erro.data.error.code : resposta.status;
      const msg = erro.success ? erro.data.error.message : `HTTP ${resposta.status}`;
      throw new ErroMeta(
        redigirTexto(`Meta: ${msg}`.split(opcoes.token).join("[removido]")),
        codigo,
        CODIGOS_LIMITE.has(codigo),
        codigo === 190,
      );
    }
    const ok = esquema.safeParse(corpo);
    if (!ok.success)
      throw new ErroMeta(
        `Meta: resposta fora do formato esperado (${ok.error.issues[0]?.path.join(".")})`,
        0,
        false,
        false,
      );
    return { dados: ok.data as z.infer<T>, uso: resposta.headers.get("x-business-use-case-usage") };
  }

  async function todasAsPaginas<T extends z.ZodType>(caminho: string, params: Record<string, string>, item: T) {
    const itens: z.infer<T>[] = [];
    let proxima: string | undefined = caminho;
    let p: Record<string, string> = { limit: "200", ...params };
    for (let i = 0; proxima && i < maxPaginas; i++) {
      const resposta: { dados: { data: unknown[]; paging?: { next?: string } } } = await get(
        proxima,
        p,
        Paginado(item),
      );
      itens.push(...(resposta.dados.data as z.infer<T>[]));
      proxima = resposta.dados.paging?.next;
      p = {}; // a URL "next" já traz os parâmetros
    }
    return itens;
  }

  const periodo = (per: Periodo): Record<string, string> =>
    "preset" in per
      ? { date_preset: per.preset }
      : { time_range: JSON.stringify({ since: per.desde, until: per.ate }) };

  return {
    /** Contas de anúncio que a BM enxerga (de clientes e próprias). */
    async listarContasDaBm(businessId: string) {
      const campos = { fields: "name,account_status" };
      const [clientes, proprias] = await Promise.all([
        todasAsPaginas(`${businessId}/client_ad_accounts`, campos, ContaResumo),
        todasAsPaginas(`${businessId}/owned_ad_accounts`, campos, ContaResumo),
      ]);
      const porId = new Map([...clientes, ...proprias].map((c) => [c.id, c]));
      return [...porId.values()];
    },

    async obterConta(contaId: string) {
      return (await get(contaId, { fields: CAMPOS_CONTA }, ContaAnuncio)).dados;
    },

    async listarAnuncios(contaId: string) {
      return todasAsPaginas(
        `${contaId}/ads`,
        { fields: "name,effective_status,configured_status,adset_id,campaign_id,ad_review_feedback,issues_info" },
        Anuncio,
      );
    },

    /** Insights por nível. Com `porDia`, uma linha por dia (time_increment=1). */
    async insights(contaId: string, nivel: NivelInsight, per: Periodo, porDia = false) {
      const nomes =
        nivel === "ad"
          ? ",ad_id,ad_name,adset_id,campaign_id"
          : nivel === "adset"
            ? ",adset_id,adset_name,campaign_id"
            : nivel === "campaign"
              ? ",campaign_id,campaign_name"
              : "";
      return todasAsPaginas(
        `${contaId}/insights`,
        {
          level: nivel,
          fields: CAMPOS_INSIGHT_BASE + nomes,
          ...periodo(per),
          ...(porDia ? { time_increment: "1" } : {}),
        },
        LinhaInsight,
      );
    },

    /** Histórico de alterações entre dois instantes (Unix em segundos). */
    async atividades(contaId: string, desde: number, ate: number) {
      return todasAsPaginas(
        `${contaId}/activities`,
        {
          since: String(desde),
          until: String(ate),
          fields:
            "event_time,event_type,translated_event_type,actor_id,actor_name,object_id,object_name,object_type,extra_data,date_time_in_timezone",
        },
        Atividade,
      );
    },
  };
}

export type ClienteMeta = ReturnType<typeof criarClienteMeta>;

/** extra_data vem como JSON em texto; devolve objeto ou null. */
export function lerExtraData(extra: string | undefined): Record<string, unknown> | null {
  if (!extra) return null;
  try {
    const v: unknown = JSON.parse(extra);
    return v && typeof v === "object" ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

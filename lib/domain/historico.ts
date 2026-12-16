/**
 * Tradução do histórico de alterações da Meta (/act_{id}/activities) para frases simples (seção 13.1).
 * Os event_type abaixo são os mais comuns; o mapa deve ser conferido com o histórico real das contas.
 * Evento sem tradução volta null: a IA pode resumir ou ele é ignorado.
 */

export type EventoConta = {
  event_type: string;
  objeto_tipo?: string | null;
  objeto_nome?: string | null;
  ator?: string | null;
  extra?: Record<string, unknown> | null;
};

type Categoria =
  | "subiu_anuncio"
  | "pausou"
  | "ativou"
  | "orcamento"
  | "publico"
  | "criativo"
  | "nova_campanha"
  | "novo_conjunto"
  | "automatico";

/** Eventos gerados pela própria Meta (não são ação do gestor) — nunca vão para o cliente. */
const AUTOMATICOS = new Set([
  "ad_review_approved",
  "ad_review_declined",
  "update_ad_bid_info",
  "first_delivery_event",
  "ad_account_billing_charge",
  "ad_account_billing_charge_failed",
  "ad_account_update_spend_limit",
  "funding_event_successful",
]);

const MAPA: Record<string, Categoria> = {
  create_ad: "subiu_anuncio",
  create_ad_set: "novo_conjunto",
  create_campaign_group: "nova_campanha",
  create_campaign: "nova_campanha",
  update_ad_set_budget: "orcamento",
  update_campaign_budget: "orcamento",
  update_ad_set_target_spec: "publico",
  update_ad_creative: "criativo",
  update_ad_run_status: "pausou",
  update_ad_set_run_status: "pausou",
  update_campaign_run_status: "pausou",
};

function categoria(e: EventoConta): Categoria | null {
  if (AUTOMATICOS.has(e.event_type)) return "automatico";
  const c = MAPA[e.event_type];
  if (!c) return null;
  if (c === "pausou") {
    // extra_data traz o status novo; sem ele, não dá para afirmar o que aconteceu
    const novo = String(
      (e.extra?.new_value as string | undefined) ?? (e.extra?.new_status as string | undefined) ?? "",
    ).toUpperCase();
    if (novo.includes("ACTIVE")) return "ativou";
    if (novo.includes("PAUSED")) return "pausou";
    return null;
  }
  return c;
}

const EMOJI: Record<Exclude<Categoria, "automatico">, string> = {
  subiu_anuncio: "✅",
  nova_campanha: "✅",
  novo_conjunto: "✅",
  ativou: "▶️",
  pausou: "⏸️",
  orcamento: "💰",
  publico: "🎯",
  criativo: "🎨",
};

function plural(n: number, um: string, varios: string) {
  return n === 1 ? um : `${n} ${varios}`;
}

/**
 * Agrupa os eventos do dia em frases curtas para o cliente.
 * Ex.: 3 × create_ad → "Subimos 3 anúncios novos".
 */
export function frasesDoDia(
  eventos: EventoConta[],
  nomeAmigavel: (nome: string | null | undefined) => string,
): {
  frases: { emoji: string; texto: string }[];
  semTraducao: EventoConta[];
} {
  const grupos = new Map<Categoria, EventoConta[]>();
  const semTraducao: EventoConta[] = [];
  for (const e of eventos) {
    const c = categoria(e);
    if (c === null) {
      semTraducao.push(e);
      continue;
    }
    if (c === "automatico") continue;
    grupos.set(c, [...(grupos.get(c) ?? []), e]);
  }

  const frases: { emoji: string; texto: string }[] = [];
  const add = (c: Exclude<Categoria, "automatico">, texto: string) => frases.push({ emoji: EMOJI[c], texto });
  const nomes = (lista: EventoConta[]) => [...new Set(lista.map((e) => nomeAmigavel(e.objeto_nome)))];

  const sub = grupos.get("subiu_anuncio");
  if (sub) {
    const ns = nomes(sub);
    add(
      "subiu_anuncio",
      ns.length === 1
        ? `Subimos o anúncio "${ns[0]}"`
        : `Subimos ${plural(ns.length, "1 anúncio novo", "anúncios novos")}`,
    );
  }
  if (grupos.get("nova_campanha")) add("nova_campanha", "Criamos uma nova campanha");
  if (grupos.get("novo_conjunto") && !grupos.get("nova_campanha"))
    add("novo_conjunto", "Criamos um novo público para os anúncios");
  const ativ = grupos.get("ativou");
  if (ativ) {
    const ns = nomes(ativ);
    add("ativou", ns.length === 1 ? `Colocamos no ar "${ns[0]}"` : `Colocamos no ar ${ns.length} anúncios`);
  }
  const pau = grupos.get("pausou");
  if (pau) {
    const ns = nomes(pau);
    add(
      "pausou",
      ns.length === 1 ? `Pausamos o anúncio "${ns[0]}"` : `Pausamos ${ns.length} anúncios que estavam rendendo menos`,
    );
  }
  if (grupos.get("orcamento")) add("orcamento", "Ajustamos o orçamento da campanha");
  if (grupos.get("publico")) add("publico", "Ajustamos o público que vê os anúncios");
  if (grupos.get("criativo")) add("criativo", "Atualizamos o texto ou a imagem de um anúncio");

  return { frases, semTraducao };
}

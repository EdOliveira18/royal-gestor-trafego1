/**
 * Métricas e contagem de leads (seção 8.1.3). Funções puras: nada de rede aqui.
 * Todo número que chega ao cliente sai destas funções (regra 0.2.9).
 */

export type Destino = "FORMULARIO_INSTANTANEO" | "WHATSAPP" | "SITE";

export type AcaoMeta = { action_type: string; value: string | number };

/**
 * Tipos de ação que contam como lead, por destino, em ordem de preferência.
 * Para cada destino usa o PRIMEIRO tipo presente, para não somar o mesmo lead duas vezes
 * (a Meta repete o lead em vários action_type agregados).
 * A lista deve ser confirmada nas contas reais (ver docs/DECISOES.md).
 */
export const TIPOS_LEAD: Record<Destino, string[]> = {
  FORMULARIO_INSTANTANEO: ["onsite_conversion.lead_grouped", "leadgen_grouped", "lead", "onsite_conversion.lead"],
  WHATSAPP: ["onsite_conversion.messaging_conversation_started_7d", "onsite_conversion.total_messaging_connection"],
  SITE: ["offsite_conversion.fb_pixel_lead", "lead"],
};

export function contarLeads(acoes: AcaoMeta[] | null | undefined, destino: Destino = "FORMULARIO_INSTANTANEO"): number {
  if (!acoes?.length) return 0;
  for (const tipo of TIPOS_LEAD[destino]) {
    const achada = acoes.find((a) => a.action_type === tipo);
    if (achada) {
      const n = Number(achada.value);
      return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
    }
  }
  return 0;
}

/** Arredonda dinheiro em 2 casas sem erro de ponto flutuante visível. */
export function arredondar(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

/** Custo por lead. `null` quando não há lead (o texto mostra "ainda sem leads"). */
export function calcularCpl(investimento: number, leads: number): number | null {
  if (!leads || leads <= 0) return null;
  return arredondar(investimento / leads);
}

export type LinhaMetrica = {
  objeto_id: string;
  objeto_nome: string | null;
  investimento: number;
  impressoes: number;
  alcance: number;
  cliques: number;
  leads: number;
};

export type Totais = {
  investimento: number;
  impressoes: number;
  alcance: number;
  cliques: number;
  leads: number;
  cpl: number | null;
};

/** Soma linhas (ex.: os anúncios de uma conta no dia). Alcance não é somável de verdade: usa o maior. */
export function somar(linhas: LinhaMetrica[]): Totais {
  const t = linhas.reduce(
    (acc, l) => ({
      investimento: acc.investimento + l.investimento,
      impressoes: acc.impressoes + l.impressoes,
      alcance: Math.max(acc.alcance, l.alcance),
      cliques: acc.cliques + l.cliques,
      leads: acc.leads + l.leads,
    }),
    { investimento: 0, impressoes: 0, alcance: 0, cliques: 0, leads: 0 },
  );
  const investimento = arredondar(t.investimento);
  return { ...t, investimento, cpl: calcularCpl(investimento, t.leads) };
}

/**
 * Melhor anúncio: o que mais trouxe lead; no empate, o menor CPL.
 * Sem nenhum lead no período, não há melhor anúncio.
 */
export function melhorAnuncio(anuncios: LinhaMetrica[]): LinhaMetrica | null {
  const comLead = anuncios.filter((a) => a.leads > 0);
  if (!comLead.length) return null;
  return [...comLead].sort((a, b) => {
    if (b.leads !== a.leads) return b.leads - a.leads;
    return a.investimento / a.leads - b.investimento / b.leads;
  })[0]!;
}

/** Média diária de um período (ex.: últimos 7 dias) para dar contexto ao dia. */
export function mediaDiaria(totais: Totais, dias: number): { investimento: number; leads: number; cpl: number | null } {
  if (dias <= 0) return { investimento: 0, leads: 0, cpl: null };
  return {
    investimento: arredondar(totais.investimento / dias),
    leads: Math.round((totais.leads / dias) * 10) / 10,
    cpl: totais.cpl,
  };
}

/**
 * Nome amigável do anúncio, sem o código da nomenclatura (seção 13.2).
 * "PORTES | VIDEO | COZINHA PLANEJADA | V1" → "Cozinha planejada"
 */
export function nomeAmigavelAnuncio(nome: string | null | undefined, codigo?: string): string {
  if (!nome) return "anúncio sem nome";
  const partes = nome
    .split("|")
    .map((p) => p.trim())
    .filter(Boolean);
  if (partes.length >= 3 && /^(VIDEO|IMAGEM)$/i.test(partes[1] ?? "")) {
    const base = partes[2]!;
    return base.charAt(0).toUpperCase() + base.slice(1).toLowerCase();
  }
  const semCodigo = codigo ? nome.replace(new RegExp(`^${codigo}\\s*\\|\\s*`, "i"), "") : nome;
  return semCodigo.trim();
}

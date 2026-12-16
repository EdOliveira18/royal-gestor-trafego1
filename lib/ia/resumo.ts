import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import type { EventoConta } from "@/lib/domain/historico";
import { numerosNaoAutorizados, numerosPermitidos, type DadosResumo } from "@/lib/domain/resumo";

/** Contrato da saída da IA no resumo diário. */
export const SaidaIaResumo = z.object({
  feitos_extra: z.array(z.string().min(3).max(140)).max(5),
  proximo_passo: z.string().min(10).max(280),
});
export type SaidaIaResumo = z.infer<typeof SaidaIaResumo>;

const PROIBIDAS = /\b(CTR|CPM|CPC|ROAS|convers[aã]o|convers[oõ]es|pixel|funil)\b|metro linear/i;

/** Regras determinísticas sobre o texto da IA (seção 12.4 e regras 5 e 6). Devolve o problema ou null. */
export function validarTextoIa(saida: SaidaIaResumo, dados: DadosResumo): string | null {
  const texto = [...saida.feitos_extra, saida.proximo_passo].join(" ");
  const estranhos = numerosNaoAutorizados(texto, numerosPermitidos(dados));
  if (estranhos.length) return `não escreva números (encontrados: ${estranhos.join(", ")})`;
  if (PROIBIDAS.test(texto)) return "usou jargão ou expressão proibida";
  return null;
}

export function promptSistemaResumo(): string {
  return readFileSync(join(process.cwd(), "lib/ia/prompts/resumo-diario.md"), "utf8");
}

export function entradaResumo(dados: DadosResumo, semTraducao: EventoConta[]): string {
  return JSON.stringify(
    {
      loja: dados.nomeFantasia,
      frases_prontas: dados.feitos.map((f) => f.texto),
      eventos_sem_traducao: semTraducao.map((e) => ({ tipo: e.event_type, objeto: e.objeto_nome, quem: e.ator })),
      nota_do_gestor: dados.notaGestor ?? null,
      retrato: {
        teve_alteracao: dados.feitos.length > 0 || semTraducao.length > 0,
        teve_leads: dados.leads > 0,
        investiu: dados.investimento > 0,
      },
    },
    null,
    2,
  );
}

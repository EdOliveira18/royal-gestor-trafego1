import { formatarBRL } from "@/lib/formato";

/**
 * Resumo diário (seção 13). Os números entram aqui pelo código; a IA (quando houver)
 * só fornece frases de "o que fizemos" sem tradução e o "próximo passo".
 */

export type DadosResumo = {
  nomeFantasia: string;
  dataRef: string; // aaaa-mm-dd
  horaGeracao: number; // 0-23
  feitos: { emoji: string; texto: string }[];
  notaGestor?: string | null;
  investimento: number;
  leads: number;
  cpl: number | null;
  melhorAnuncio: string | null;
  proximoPasso?: string | null;
  motivoSemAlteracao?: string | null;
};

const PROXIMO_PASSO_PADRAO = "Seguir acompanhando os anúncios e ajustar só quando os números pedirem.";
const MOTIVO_PADRAO =
  "Monitoramos a conta e mantivemos tudo como estava, porque os anúncios ainda estão na fase de aprendizado da Meta e mexer agora atrapalharia os resultados.";

function ddmm(dataRef: string): string {
  const [, m, d] = dataRef.split("-");
  return `${d}/${m}`;
}

/** Valor sem o "R$ " (o template já tem o prefixo). */
function reais(v: number): string {
  return formatarBRL(v).replace(/^R\$\s?/, "");
}

function linhasFeitos(d: DadosResumo): string[] {
  const itens = d.feitos.map((f) => `${f.emoji} ${f.texto}`);
  if (d.notaGestor?.trim()) itens.push(`📝 ${d.notaGestor.trim()}`);
  if (!itens.length) itens.push(`🔎 ${d.motivoSemAlteracao?.trim() || MOTIVO_PADRAO}`);
  return itens;
}

function linhaCpl(d: DadosResumo): string {
  return d.cpl === null ? "💲 Custo por lead: ainda sem leads hoje" : `💲 Custo por lead R$ ${reais(d.cpl)}`;
}

function textoLeads(n: number): string {
  return n === 1 ? "1 lead" : `${n} leads`;
}

/** Versão multilinha (seção 13.2). */
export function textoWhatsapp(d: DadosResumo): string {
  const linhas = [
    `📊 *Resumo do dia | ${d.nomeFantasia} | ${ddmm(d.dataRef)}*`,
    "",
    "*O que fizemos hoje*",
    ...linhasFeitos(d),
    "",
    `*Como foram as campanhas* (até as ${d.horaGeracao}h)`,
    `💰 Investimento R$ ${reais(d.investimento)}`,
    `📥 ${textoLeads(d.leads)}`,
    linhaCpl(d),
  ];
  if (d.melhorAnuncio) linhas.push(`🏆 Melhor anúncio "${d.melhorAnuncio}"`);
  if (d.leads === 0 && d.investimento > 0) {
    linhas.push("", "Hoje ainda não entrou nenhum contato. Já estamos olhando os anúncios para entender o motivo.");
  }
  linhas.push("", "*Próximo passo*", d.proximoPasso?.trim() || PROXIMO_PASSO_PADRAO);
  return linhas.join("\n");
}

/** Remove quebras, tabs e espaços repetidos (variável de template do WhatsApp não aceita). */
export function umaLinha(texto: string): string {
  return texto
    .replace(/[\r\n\t]+/g, " ")
    .replace(/ {2,}/g, " ")
    .trim();
}

function primeiraMinuscula(t: string) {
  return t.charAt(0).toLowerCase() + t.slice(1);
}

/** Versão compacta: uma linha, até 900 caracteres (seção 13.3). */
export function textoCompacto(d: DadosResumo, limite = 900): string {
  const feitos = d.feitos.length
    ? d.feitos.map((f) => primeiraMinuscula(f.texto)).join("; ")
    : "monitoramos a conta e mantivemos tudo como estava";
  const numeros =
    d.cpl === null
      ? `Investimento R$ ${reais(d.investimento)}, ${textoLeads(d.leads)}, ainda sem leads hoje`
      : `Investimento R$ ${reais(d.investimento)}, ${textoLeads(d.leads)}, custo por lead R$ ${reais(d.cpl)}`;
  const melhor = d.melhorAnuncio ? ` Melhor anúncio: "${d.melhorAnuncio}".` : "";
  const proximo = d.proximoPasso?.trim() || PROXIMO_PASSO_PADRAO;
  let texto = umaLinha(
    `Resumo de hoje (${ddmm(d.dataRef)}): ${feitos}. ${numeros}.${melhor} Próximo passo: ${proximo}`,
  );
  if (texto.length > limite) texto = `${texto.slice(0, limite - 1).trimEnd()}…`;
  return texto;
}

/** Números que podem aparecer no texto (em formato brasileiro) para o verificador. */
export function numerosPermitidos(d: DadosResumo): string[] {
  const base = [reais(d.investimento), String(d.leads), String(d.horaGeracao), ...ddmm(d.dataRef).split("/")];
  if (d.cpl !== null) base.push(reais(d.cpl));
  return base;
}

/**
 * Verificador de números (seção 12.4): todo número escrito pela IA precisa estar entre os números do dia.
 * Devolve os números estranhos encontrados (lista vazia = texto aprovado).
 */
export function numerosNaoAutorizados(textoIa: string, permitidos: string[]): string[] {
  // Prazos ("por 48h", "em 7 dias", "3 semanas") não são métricas: ficam fora da checagem
  const semPrazos = textoIa.replace(/\b\d+\s?(?:h\b|horas?\b|dias?\b|semanas?\b|meses\b|m[eê]s\b)/gi, " ");
  const achados = semPrazos.match(/\d+(?:[.,]\d+)*/g) ?? [];
  const normal = (s: string) =>
    s
      .replace(/\./g, "")
      .replace(",", ".")
      .replace(/^0+(?=\d)/, "");
  const ok = new Set(permitidos.map(normal));
  return achados.filter((n) => !ok.has(normal(n)));
}

import { describe, expect, it } from "vitest";
import { frasesDoDia } from "./historico";
import { nomeAmigavelAnuncio } from "./metricas";
import {
  numerosNaoAutorizados,
  numerosPermitidos,
  textoCompacto,
  textoWhatsapp,
  umaLinha,
  type DadosResumo,
} from "./resumo";

const base: DadosResumo = {
  nomeFantasia: "Portes Movelaria",
  dataRef: "2026-12-16",
  horaGeracao: 18,
  feitos: [
    { emoji: "✅", texto: "Subimos 2 anúncios novos" },
    { emoji: "⏸️", texto: 'Pausamos o anúncio "Closet casal"' },
  ],
  investimento: 48.2,
  leads: 6,
  cpl: 8.03,
  melhorAnuncio: "Cozinha planejada",
  proximoPasso: "Acompanhar os anúncios novos por 48h.",
};

describe("texto do resumo (multilinha)", () => {
  it("segue o modelo da seção 13.2", () => {
    expect(textoWhatsapp(base)).toBe(
      [
        "📊 *Resumo do dia | Portes Movelaria | 16/12*",
        "",
        "*O que fizemos hoje*",
        "✅ Subimos 2 anúncios novos",
        '⏸️ Pausamos o anúncio "Closet casal"',
        "",
        "*Como foram as campanhas* (até as 18h)",
        "💰 Investimento R$ 48,20",
        "📥 6 leads",
        "💲 Custo por lead R$ 8,03",
        '🏆 Melhor anúncio "Cozinha planejada"',
        "",
        "*Próximo passo*",
        "Acompanhar os anúncios novos por 48h.",
      ].join("\n"),
    );
  });

  it("dia sem alteração explica que a conta foi monitorada", () => {
    const t = textoWhatsapp({ ...base, feitos: [] });
    expect(t).toContain("🔎 Monitoramos a conta e mantivemos tudo como estava");
    expect(t).toContain("fase de aprendizado");
  });

  it("zero lead não esconde: mostra o número e o que está sendo feito", () => {
    const t = textoWhatsapp({ ...base, leads: 0, cpl: null, melhorAnuncio: null });
    expect(t).toContain("📥 0 leads");
    expect(t).toContain("Custo por lead: ainda sem leads hoje");
    expect(t).toContain("ainda não entrou nenhum contato");
    expect(t).not.toContain("Melhor anúncio");
  });

  it("inclui a nota do gestor", () => {
    expect(textoWhatsapp({ ...base, notaGestor: "Conversamos com o editor sobre os vídeos novos" })).toContain(
      "📝 Conversamos com o editor sobre os vídeos novos",
    );
  });

  it("não usa jargão nem expressões proibidas", () => {
    const t = textoWhatsapp(base) + textoCompacto(base);
    expect(t).not.toMatch(/\b(CTR|CPM|ROAS|convers[ãa]o)\b/i);
    expect(t).not.toMatch(/metro linear/i);
  });
});

describe("versão compacta", () => {
  it("uma linha, sem tab nem espaço duplo, até 900 caracteres", () => {
    const t = textoCompacto(base);
    expect(t).toBe(
      'Resumo de hoje (16/12): subimos 2 anúncios novos; pausamos o anúncio "Closet casal". Investimento R$ 48,20, 6 leads, custo por lead R$ 8,03. Melhor anúncio: "Cozinha planejada". Próximo passo: Acompanhar os anúncios novos por 48h.',
    );
    expect(t).not.toMatch(/[\n\r\t]| {2,}/);
  });
  it("corta em 900 caracteres mesmo com texto enorme", () => {
    const t = textoCompacto({ ...base, proximoPasso: "x ".repeat(2000) });
    expect(t.length).toBeLessThanOrEqual(900);
    expect(t).not.toMatch(/ {2,}/);
  });
  it("umaLinha limpa quebras e espaços", () => {
    expect(umaLinha("a\n\nb\t c     d")).toBe("a b c d");
  });
});

describe("verificador de números", () => {
  const ok = numerosPermitidos(base);
  it("aprova números que vieram dos dados", () => {
    expect(numerosNaoAutorizados("Hoje foram 6 leads com R$ 48,20 até as 18h.", ok)).toEqual([]);
  });
  it("prazos não contam como número inventado", () => {
    expect(numerosNaoAutorizados("Vamos acompanhar por 48h e revisar em 7 dias.", ok)).toEqual([]);
  });
  it("pega número inventado pela IA", () => {
    expect(numerosNaoAutorizados("Esperamos 20 leads amanhã com custo de R$ 5,00.", ok)).toEqual(["20", "5,00"]);
  });
});

describe("frases do histórico", () => {
  const nome = (n: string | null | undefined) => nomeAmigavelAnuncio(n);
  it("agrupa eventos repetidos e ignora os automáticos da Meta", () => {
    const { frases, semTraducao } = frasesDoDia(
      [
        { event_type: "create_ad", objeto_nome: "PORTES | VIDEO | COZINHA | V1" },
        { event_type: "create_ad", objeto_nome: "PORTES | IMAGEM | CLOSET | V1" },
        {
          event_type: "update_ad_run_status",
          objeto_nome: "PORTES | VIDEO | SALA | V1",
          extra: { new_value: "PAUSED" },
        },
        { event_type: "update_campaign_budget", objeto_nome: "PORTES | LEADS | FORM | 2026-12" },
        { event_type: "ad_review_approved", objeto_nome: "x" },
        { event_type: "evento_desconhecido", objeto_nome: "y" },
      ],
      nome,
    );
    expect(frases.map((f) => f.texto)).toEqual([
      "Subimos 2 anúncios novos",
      'Pausamos o anúncio "Sala"',
      "Ajustamos o orçamento da campanha",
    ]);
    expect(semTraducao.map((e) => e.event_type)).toEqual(["evento_desconhecido"]);
  });
  it("status sem valor novo não vira afirmação", () => {
    const { frases, semTraducao } = frasesDoDia([{ event_type: "update_ad_run_status", objeto_nome: "a" }], nome);
    expect(frases).toEqual([]);
    expect(semTraducao).toHaveLength(1);
  });
});

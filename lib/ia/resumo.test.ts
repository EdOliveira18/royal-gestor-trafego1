import { describe, expect, it } from "vitest";
import { z } from "zod";
import type { DadosResumo } from "@/lib/domain/resumo";
import { entradaResumo, promptSistemaResumo, SaidaIaResumo, validarTextoIa } from "./resumo";

const dados: DadosResumo = {
  nomeFantasia: "Portes",
  dataRef: "2026-12-16",
  horaGeracao: 18,
  feitos: [{ emoji: "✅", texto: "Subimos 2 anúncios novos" }],
  investimento: 48.2,
  leads: 6,
  cpl: 8.03,
  melhorAnuncio: "Cozinha",
};

describe("contrato da IA no resumo", () => {
  it("aceita saída válida e gera JSON Schema para structured outputs", () => {
    const ok = SaidaIaResumo.safeParse({ feitos_extra: [], proximo_passo: "Acompanhar os anúncios novos por 48h." });
    expect(ok.success).toBe(true);
    const schema = z.toJSONSchema(SaidaIaResumo) as { properties: Record<string, unknown>; required: string[] };
    expect(Object.keys(schema.properties)).toEqual(["feitos_extra", "proximo_passo"]);
    expect(schema.required).toEqual(["feitos_extra", "proximo_passo"]);
  });
  it("recusa frase longa demais", () => {
    expect(
      SaidaIaResumo.safeParse({ feitos_extra: ["x".repeat(141)], proximo_passo: "Seguir acompanhando." }).success,
    ).toBe(false);
  });
});

describe("validação determinística do texto da IA", () => {
  it("aprova texto sem números e sem jargão", () => {
    expect(
      validarTextoIa(
        { feitos_extra: ["Ajustamos o público para a região da loja"], proximo_passo: "Acompanhar por 48h." },
        dados,
      ),
    ).toBeNull();
  });
  it("recusa número inventado", () => {
    expect(validarTextoIa({ feitos_extra: [], proximo_passo: "A meta é chegar a 30 leads amanhã." }, dados)).toMatch(
      /30/,
    );
  });
  it("recusa jargão e expressão proibida", () => {
    expect(validarTextoIa({ feitos_extra: [], proximo_passo: "Vamos melhorar o CTR dos anúncios." }, dados)).toMatch(
      /jargão/,
    );
    expect(
      validarTextoIa({ feitos_extra: ["Preço por metro linear"], proximo_passo: "Seguir acompanhando." }, dados),
    ).toMatch(/proibida/);
  });
});

describe("prompt e entrada", () => {
  it("o prompt versionado proíbe números e jargão", () => {
    const p = promptSistemaResumo();
    expect(p).toMatch(/NÃO escreva nenhum número/);
    expect(p).toMatch(/metro linear/);
  });
  it("a entrada não leva números do dia para a IA", () => {
    const e = entradaResumo(dados, [{ event_type: "update_ad_set_bidding", objeto_nome: "Conjunto 1" }]);
    expect(e).not.toMatch(/48[.,]2|8[.,]03/);
    expect(JSON.parse(e).retrato).toEqual({ teve_alteracao: true, teve_leads: true, investiu: true });
  });
});

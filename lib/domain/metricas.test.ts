import { describe, expect, it } from "vitest";
import { calcularCpl, contarLeads, melhorAnuncio, nomeAmigavelAnuncio, somar, type LinhaMetrica } from "./metricas";

describe("contarLeads", () => {
  it("usa o tipo agregado do formulário e não soma duplicado", () => {
    const acoes = [
      { action_type: "lead", value: "6" },
      { action_type: "onsite_conversion.lead_grouped", value: "6" },
      { action_type: "link_click", value: "40" },
    ];
    expect(contarLeads(acoes, "FORMULARIO_INSTANTANEO")).toBe(6);
  });
  it("cai para o próximo tipo quando o preferido não vem", () => {
    expect(contarLeads([{ action_type: "lead", value: 3 }])).toBe(3);
  });
  it("conta conversas no destino WhatsApp", () => {
    const acoes = [{ action_type: "onsite_conversion.messaging_conversation_started_7d", value: "4" }];
    expect(contarLeads(acoes, "WHATSAPP")).toBe(4);
    expect(contarLeads(acoes, "FORMULARIO_INSTANTANEO")).toBe(0);
  });
  it("sem ações ou valor inválido é zero", () => {
    expect(contarLeads(undefined)).toBe(0);
    expect(contarLeads([{ action_type: "lead", value: "abc" }])).toBe(0);
  });
});

describe("cálculos", () => {
  const a = (id: string, investimento: number, leads: number): LinhaMetrica => ({
    objeto_id: id,
    objeto_nome: `PORTES | VIDEO | ANUNCIO ${id} | V1`,
    investimento,
    impressoes: 100,
    alcance: 80,
    cliques: 5,
    leads,
  });

  it("CPL nulo sem lead e arredondado em centavos", () => {
    expect(calcularCpl(48.2, 0)).toBeNull();
    expect(calcularCpl(48.2, 6)).toBe(8.03);
  });

  it("soma o dia", () => {
    const t = somar([a("1", 10.1, 1), a("2", 20.2, 2)]);
    expect(t).toMatchObject({ investimento: 30.3, leads: 3, cpl: 10.1, impressoes: 200, alcance: 80 });
  });

  it("melhor anúncio: mais leads; empate pelo menor CPL; sem lead não há", () => {
    expect(melhorAnuncio([a("1", 30, 2), a("2", 10, 3)])?.objeto_id).toBe("2");
    expect(melhorAnuncio([a("1", 30, 3), a("2", 10, 3)])?.objeto_id).toBe("2");
    expect(melhorAnuncio([a("1", 30, 0)])).toBeNull();
  });

  it("nome amigável tira a nomenclatura", () => {
    expect(nomeAmigavelAnuncio("PORTES | VIDEO | COZINHA PLANEJADA | V1")).toBe("Cozinha planejada");
    expect(nomeAmigavelAnuncio("Anúncio antigo da loja")).toBe("Anúncio antigo da loja");
    expect(nomeAmigavelAnuncio(null)).toBe("anúncio sem nome");
  });
});

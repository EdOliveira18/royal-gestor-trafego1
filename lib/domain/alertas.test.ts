import { describe, expect, it } from "vitest";
import { avaliarAlertas, LIMITES_PADRAO, reconciliar, type RetratoCliente } from "./alertas";

const saudavel: RetratoCliente = {
  clienteId: "c1",
  nome: "Portes",
  status: "ativo",
  dataRef: "2026-12-16",
  horaAtual: 15,
  conta: { id: "act_1", account_status: 1 },
  anuncios: [{ id: "ad1", nome: "Cozinha", effective_status: "ACTIVE" }],
  deveriaRodar: true,
  gastoHoje: 30,
  leads48h: 8,
  gasto48h: 90,
  cplOntem: 10,
  cplAlvo: 12,
  cplMedia7d: 11,
  frequencia7d: 1.8,
  diasDesdeReuniaoMensal: 10,
};
const tipos = (r: RetratoCliente, l = LIMITES_PADRAO) => avaliarAlertas(r, l).map((a) => a.tipo);

describe("motor de alertas", () => {
  it("conta saudável não gera alerta", () => {
    expect(tipos(saudavel)).toEqual([]);
  });

  it("conta com pagamento pendente é crítica para gestor e admin", () => {
    const [a] = avaliarAlertas({ ...saudavel, conta: { id: "act_1", account_status: 3 } });
    expect(a).toMatchObject({ tipo: "conta_problema", severidade: "critica", destinatarios: ["gestor", "admin"] });
    expect(a!.titulo).toContain("pagamento pendente");
  });

  it("anúncio reprovado gera um alerta por anúncio", () => {
    const r = avaliarAlertas({
      ...saudavel,
      anuncios: [
        { id: "a", nome: "A", effective_status: "DISAPPROVED" },
        { id: "b", nome: "B", effective_status: "WITH_ISSUES" },
        { id: "c", nome: "C", effective_status: "ACTIVE" },
      ],
    });
    expect(r.map((a) => a.chave)).toEqual(["anuncio_problema:a:2026-12-16", "anuncio_problema:b:2026-12-16"]);
  });

  it("sem gasto só a partir das 14h e só se deveria rodar", () => {
    expect(tipos({ ...saudavel, gastoHoje: 0, horaAtual: 13 })).toEqual([]);
    expect(tipos({ ...saudavel, gastoHoje: 0, horaAtual: 14 })).toEqual(["sem_gasto"]);
    expect(tipos({ ...saudavel, gastoHoje: 0, horaAtual: 16, deveriaRodar: false })).toEqual([]);
  });

  it("sem leads em 48h com gasto", () => {
    expect(tipos({ ...saudavel, leads48h: 0 })).toEqual(["sem_leads"]);
    expect(tipos({ ...saudavel, leads48h: 0, gasto48h: 0 })).toEqual([]);
  });

  it("CPL alto contra o alvo, ou contra a média sem alvo", () => {
    expect(tipos({ ...saudavel, cplOntem: 18 })).toEqual([]); // 18 = 1,5 × 12, não passa
    expect(tipos({ ...saudavel, cplOntem: 18.5 })).toEqual(["cpl_alto"]);
    expect(tipos({ ...saudavel, cplAlvo: null, cplMedia7d: 10, cplOntem: 16 })).toEqual(["cpl_alto"]);
    expect(tipos({ ...saudavel, cplOntem: null })).toEqual([]);
  });

  it("frequência acima de 3", () => {
    expect(tipos({ ...saudavel, frequencia7d: 3.4 })).toEqual(["frequencia_alta"]);
  });

  it("saldo baixo só com o alerta ligado", () => {
    const r = { ...saudavel, saldoDisponivel: 50, verbaDiaria: 30 };
    expect(tipos(r)).toEqual([]);
    expect(tipos(r, { ...LIMITES_PADRAO, alerta_saldo_ativo: true })).toEqual(["saldo_baixo"]);
  });

  it("onboarding acima de 10 dias vai para o admin", () => {
    const [a] = avaliarAlertas({ ...saudavel, status: "onboarding", diasEmOnboarding: 11 });
    expect(a).toMatchObject({ tipo: "onboarding_atrasado", destinatarios: ["admin"] });
  });

  it("reunião mensal acima de 30 dias vai para gestor e CS", () => {
    const [a] = avaliarAlertas({ ...saudavel, diasDesdeReuniaoMensal: 31 });
    expect(a).toMatchObject({ tipo: "reuniao_mensal", destinatarios: ["gestor", "cs"] });
  });

  it("cliente pausado não gera alerta de desempenho", () => {
    expect(tipos({ ...saudavel, status: "pausado", leads48h: 0, gastoHoje: 0, frequencia7d: 5 })).toEqual([]);
  });
});

describe("reconciliação", () => {
  it("abre os novos e resolve sozinho o que sumiu", () => {
    const atuais = avaliarAlertas({ ...saudavel, leads48h: 0 });
    const r = reconciliar(atuais, [{ chave: "sem_gasto:c1:2026-12-16" }]);
    expect(r.abrir.map((a) => a.tipo)).toEqual(["sem_leads"]);
    expect(r.resolver).toEqual(["sem_gasto:c1:2026-12-16"]);
  });
  it("não duplica o que já está aberto", () => {
    const atuais = avaliarAlertas({ ...saudavel, leads48h: 0 });
    expect(reconciliar(atuais, [{ chave: atuais[0]!.chave }]).abrir).toEqual([]);
  });
});

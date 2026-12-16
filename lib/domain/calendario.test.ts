import { describe, expect, it } from "vitest";
import { eventosPorDia, gradeDoMes, lerMes, mesVizinho } from "./calendario";

describe("grade do mês", () => {
  it("dezembro de 2026 começa numa terça e cobre semanas completas", () => {
    const g = gradeDoMes(2026, 12);
    expect(g[0]![0]).toEqual({ data: "2026-11-29", doMes: false });
    expect(g[0]![2]).toEqual({ data: "2026-12-01", doMes: true });
    expect(g.at(-1)!.at(-1)).toEqual({ data: "2027-01-02", doMes: false });
    expect(g.every((s) => s.length === 7)).toBe(true);
  });
  it("lê e navega entre meses", () => {
    expect(lerMes("2027-02", "2026-12-16")).toEqual({ ano: 2027, mes: 2 });
    expect(lerMes("lixo", "2026-12-16")).toEqual({ ano: 2026, mes: 12 });
    expect(mesVizinho(2026, 12, 1)).toBe("2027-01");
    expect(mesVizinho(2026, 1, -1)).toBe("2025-12");
  });
});

describe("eventos", () => {
  const base = {
    hoje: "2026-12-16",
    onboardingMaxDias: 10,
    clientes: [
      {
        id: "a",
        nome: "Portes",
        status: "ativo",
        data_inicio: "2026-11-01",
        data_proxima_reuniao_mensal: "2026-12-10",
      },
      { id: "b", nome: "Zimmari", status: "onboarding", data_inicio: "2026-12-12", data_proxima_reuniao_mensal: null },
      {
        id: "c",
        nome: "Encerrada",
        status: "encerrado",
        data_inicio: "2026-12-01",
        data_proxima_reuniao_mensal: "2026-12-20",
      },
    ],
    reunioes: [{ cliente_id: "a", data: "2026-12-03T14:00:00+00:00", tipo: "mensal" }],
    pedidos: [
      { cliente_id: "a", prazo: "2026-12-15", status: "em_producao", formato: "video", quantidade: 2 },
      { cliente_id: "a", prazo: "2026-12-18", status: "aprovado", formato: "imagem", quantidade: 1 },
    ],
  };
  const m = eventosPorDia(base);

  it("reunião mensal passada fica marcada como atrasada", () => {
    expect(m.get("2026-12-10")).toEqual([
      expect.objectContaining({ tipo: "reuniao_mensal", cliente: "Portes", atrasado: true }),
    ]);
  });
  it("onboarding ganha o prazo de 10 dias", () => {
    expect(m.get("2026-12-22")).toEqual([
      expect.objectContaining({ tipo: "fim_onboarding", cliente: "Zimmari", atrasado: false }),
    ]);
  });
  it("reunião registrada e prazo de criativo aberto entram; aprovado não", () => {
    expect(m.get("2026-12-03")?.[0]).toMatchObject({ tipo: "reuniao", titulo: "Reunião mensal (feita)" });
    expect(m.get("2026-12-15")?.[0]).toMatchObject({ tipo: "prazo_criativo", titulo: "2 vídeo(s)", atrasado: true });
    expect(m.get("2026-12-18")).toBeUndefined();
  });
  it("cliente encerrado não aparece", () => {
    expect(m.get("2026-12-20")).toBeUndefined();
  });
});

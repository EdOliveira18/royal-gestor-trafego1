import { describe, expect, it } from "vitest";
import { dataNoFuso, dentroDaJanelaDeEnvio, ehDiaDeResumo, horaNoFuso } from "./agenda";

// Brasília = UTC−3
const sp = (iso: string) => new Date(`${iso}-03:00`);

describe("janela de envio (8h às 20h30)", () => {
  it("permite dentro da janela", () => {
    expect(dentroDaJanelaDeEnvio(sp("2026-12-16T08:00:00"))).toBe(true);
    expect(dentroDaJanelaDeEnvio(sp("2026-12-16T18:30:00"))).toBe(true);
    expect(dentroDaJanelaDeEnvio(sp("2026-12-16T20:30:59"))).toBe(true);
  });
  it("bloqueia fora, inclusive o disparo das 20h45", () => {
    expect(dentroDaJanelaDeEnvio(sp("2026-12-16T07:59:00"))).toBe(false);
    expect(dentroDaJanelaDeEnvio(sp("2026-12-16T20:31:00"))).toBe(false);
    expect(dentroDaJanelaDeEnvio(sp("2026-12-16T20:45:00"))).toBe(false);
  });
});

describe("dias de resumo", () => {
  it("padrão segunda a sexta", () => {
    expect(ehDiaDeResumo(sp("2026-12-16T18:00:00"), null)).toBe(true); // quarta
    expect(ehDiaDeResumo(sp("2026-12-19T18:00:00"), null)).toBe(false); // sábado
  });
  it("cliente que inclui sábado", () => {
    expect(ehDiaDeResumo(sp("2026-12-19T18:00:00"), [1, 2, 3, 4, 5, 6])).toBe(true);
  });
  it("usa o dia de Brasília mesmo quando em UTC já é outro dia", () => {
    // sexta 22h em Brasília = sábado 01h UTC
    expect(ehDiaDeResumo(new Date("2026-12-19T01:00:00Z"), null)).toBe(true);
    expect(dataNoFuso(new Date("2026-12-19T01:00:00Z"))).toBe("2026-12-18");
    expect(horaNoFuso(sp("2026-12-16T18:05:00"))).toBe(18);
  });
});

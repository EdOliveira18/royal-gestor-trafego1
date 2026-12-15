import { describe, expect, it } from "vitest";
import { formatarBRL, formatarData, formatarDataHora } from "./formato";

describe("formatos brasileiros", () => {
  it("moeda", () => {
    expect(formatarBRL(1234.56)).toBe("R$ 1.234,56");
    expect(formatarBRL(0)).toBe("R$ 0,00");
  });
  it("data no fuso de São Paulo (UTC−3)", () => {
    // 02:30 UTC do dia 16 ainda é dia 15 em Brasília
    expect(formatarData("2026-12-16T02:30:00Z")).toBe("15/12/2026");
    expect(formatarDataHora("2026-12-16T02:30:00Z")).toBe("15/12/2026 23:30");
  });
});

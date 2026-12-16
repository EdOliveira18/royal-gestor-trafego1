import { describe, expect, it } from "vitest";
import { menuDoPapel, podeAcessar } from "./papeis";

describe("menu por papel", () => {
  it("editor só vê a fila de criativos", () => {
    expect(menuDoPapel("editor").map((m) => m.href)).toEqual(["/notificacoes", "/criativos"]);
    expect(podeAcessar("editor", "/")).toBe(false);
    expect(podeAcessar("editor", "/configuracoes")).toBe(false);
    expect(podeAcessar("editor", "/criativos/123")).toBe(true);
  });
  it("configurações só para admin", () => {
    expect(podeAcessar("admin", "/configuracoes")).toBe(true);
    expect(podeAcessar("gestor_trafego", "/configuracoes")).toBe(false);
    expect(podeAcessar("cs", "/configuracoes/usuarios")).toBe(false);
  });
  it("CS vê clientes mas não resumos; editor não vê clientes", () => {
    expect(podeAcessar("cs", "/clientes/abc")).toBe(true);
    expect(podeAcessar("cs", "/resumos")).toBe(false);
    expect(podeAcessar("editor", "/clientes")).toBe(false);
  });
  it("CS não acessa a fila de criativos", () => {
    expect(podeAcessar("cs", "/criativos")).toBe(false);
    expect(podeAcessar("cs", "/")).toBe(true);
  });
});

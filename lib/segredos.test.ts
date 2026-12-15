import { describe, expect, it } from "vitest";
import { semSegredos } from "./segredos";

describe("semSegredos", () => {
  it("remove chaves sensíveis em qualquer nível", () => {
    expect(
      semSegredos({ nome: "x", access_token: "abc", aninhado: [{ Authorization: "Bearer y", ok: 1 }], api_key: "k" }),
    ).toEqual({
      nome: "x",
      access_token: "[removido]",
      aninhado: [{ Authorization: "[removido]", ok: 1 }],
      api_key: "[removido]",
    });
  });
  it("mantém valores simples", () => {
    expect(semSegredos("texto")).toBe("texto");
    expect(semSegredos(null)).toBe(null);
  });
});

import { redigirTexto } from "./segredos";

describe("redigirTexto", () => {
  it("apaga tokens dentro de textos", () => {
    const t = redigirTexto(
      "GET https://graph.facebook.com/v24.0/me?access_token=EAAB123abc&fields=id falhou; Authorization: Bearer abc.def; chave sk-ant-api03-xyz",
    );
    expect(t).not.toMatch(/EAAB123abc|abc\.def|sk-ant-api03-xyz/);
    expect(t).toContain("access_token=[removido]");
    expect(t).toContain("fields=id");
  });
});

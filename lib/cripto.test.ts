import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { cifrar, decifrar } from "./cripto";

const chave = randomBytes(32).toString("base64");

describe("cripto AES-256-GCM", () => {
  it("cifra e decifra", () => {
    const pacote = cifrar('{"access_token":"abc"}', chave);
    expect(pacote).not.toContain("abc");
    expect(decifrar(pacote, chave)).toBe('{"access_token":"abc"}');
  });

  it("cada cifragem usa IV novo", () => {
    expect(cifrar("x", chave)).not.toBe(cifrar("x", chave));
  });

  it("rejeita pacote adulterado", () => {
    const [v, iv, tag] = cifrar("segredo", chave).split(".");
    const adulterado = [v, iv, tag, Buffer.from("outra coisa").toString("base64url")].join(".");
    expect(() => decifrar(adulterado, chave)).toThrow();
  });

  it("rejeita chave errada ou ausente", () => {
    const pacote = cifrar("segredo", chave);
    expect(() => decifrar(pacote, randomBytes(32).toString("base64"))).toThrow();
    expect(() => cifrar("x", "")).toThrow(/CHAVE_CRIPTOGRAFIA/);
    expect(() => cifrar("x", randomBytes(16).toString("base64"))).toThrow(/32 bytes/);
  });
});

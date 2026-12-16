import { describe, expect, it } from "vitest";
import { CadastroCliente, mencionaValorDeContrato, semaforo } from "./cliente";

describe("cadastro do cliente", () => {
  it("normaliza o código e converte números no formato brasileiro", () => {
    const c = CadastroCliente.parse({
      nome_fantasia: "Portes Movelaria",
      codigo: "  portes ",
      uf: "sp",
      verba_diaria_brl: "1.250,50",
      raio_padrao_km: "15",
      envio_resumo_automatico: "on",
      site: "",
    });
    expect(c).toMatchObject({
      codigo: "PORTES",
      uf: "SP",
      verba_diaria_brl: 1250.5,
      raio_padrao_km: 15,
      envio_resumo_automatico: true,
      site: null,
    });
  });
  it("remove acentos e espaços do código", () => {
    expect(CadastroCliente.parse({ nome_fantasia: "Ará Móveis", codigo: "Ará Móveis" }).codigo).toBe("ARAMOVEIS");
  });
  it("recusa código inválido e link sem https", () => {
    expect(CadastroCliente.safeParse({ nome_fantasia: "X", codigo: "A" }).success).toBe(false);
    expect(
      CadastroCliente.safeParse({ nome_fantasia: "Loja", codigo: "LOJA", politica_privacidade_url: "loja.com" })
        .success,
    ).toBe(false);
  });
  it("não tem nenhum campo de valor de contrato", () => {
    const campos = Object.keys(CadastroCliente.shape).join(" ");
    expect(campos).not.toMatch(/contrato|mensalidade|parcela|fee|valor_pago/);
  });
});

describe("valor de contrato em texto livre", () => {
  it("detecta e deixa passar verba de anúncio", () => {
    expect(mencionaValorDeContrato("Mensalidade de R$ 2.500")).toBe(true);
    expect(mencionaValorDeContrato("parcela 3 de 12")).toBe(true);
    expect(mencionaValorDeContrato("Verba de anúncio R$ 50 por dia")).toBe(false);
  });
});

describe("semáforo", () => {
  it("classifica pelo CPL de 7 dias contra o alvo", () => {
    expect(semaforo(10, 12, 20, 200)).toBe("verde");
    expect(semaforo(15, 12, 20, 300)).toBe("amarelo");
    expect(semaforo(20, 12, 10, 200)).toBe("vermelho");
    expect(semaforo(null, 12, 0, 100)).toBe("vermelho");
    expect(semaforo(null, null, 0, 0)).toBe("cinza");
  });
});

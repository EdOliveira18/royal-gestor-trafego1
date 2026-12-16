import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { criarClienteGhl, ErroGhl, idDoCampo } from "./cliente";
import { destinoDoEnvio, linkWhatsapp } from "./envio";

const B = "https://services.leadconnectorhq.com";
const server = setupServer();
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const ghl = criarClienteGhl({ token: "pit-token-de-teste-0123456789abcdef" });

describe("cliente GHL", () => {
  it("manda token e cabeçalho Version e grava campos como { id, field_value }", async () => {
    let cabecalhos: Headers | undefined;
    let corpo: unknown;
    server.use(
      http.put(`${B}/contacts/ct1`, async ({ request }) => {
        cabecalhos = request.headers;
        corpo = await request.json();
        return HttpResponse.json({ contact: { id: "ct1" } });
      }),
    );
    await ghl.gravarCampos("ct1", [{ id: "cf1", field_value: "Resumo" }]);
    expect(cabecalhos?.get("authorization")).toBe("Bearer pit-token-de-teste-0123456789abcdef");
    expect(cabecalhos?.get("version")).toBe("2021-07-28");
    expect(corpo).toEqual({ customFields: [{ id: "cf1", field_value: "Resumo" }] });
  });

  it("coloca o contato no workflow", async () => {
    server.use(http.post(`${B}/contacts/ct1/workflow/wf1`, () => HttpResponse.json({ succeded: true })));
    expect(await ghl.adicionarAoWorkflow("ct1", "wf1")).toBe(true);
  });

  it("acha o id do campo pela chave", async () => {
    server.use(
      http.get(`${B}/locations/loc1/customFields`, () =>
        HttpResponse.json({
          customFields: [
            { id: "cf1", name: "Resumo diário", fieldKey: "contact.resumo_diario" },
            { id: "cf2", name: "Resumo compacto", fieldKey: "contact.resumo_diario_compacto" },
          ],
        }),
      ),
    );
    const campos = await ghl.listarCamposPersonalizados("loc1");
    expect(idDoCampo(campos, "resumo_diario")).toBe("cf1");
    expect(() => idDoCampo(campos, "aviso_cliente")).toThrow(/guia 17.3/);
  });

  it("busca contato pelo telefone", async () => {
    server.use(
      http.get(`${B}/contacts/search/duplicate`, ({ request }) => {
        expect(new URL(request.url).searchParams.get("number")).toBe("+5512999990000");
        return HttpResponse.json({ contact: { id: "ct9", name: "Portes" } });
      }),
    );
    expect((await ghl.buscarContatoPorTelefone("loc1", "+5512999990000"))?.id).toBe("ct9");
  });

  it("erro de limite e token fora da mensagem", async () => {
    server.use(
      http.put(`${B}/contacts/ct1`, () =>
        HttpResponse.json({ message: "Too many requests for pit-token-de-teste-0123456789abcdef" }, { status: 429 }),
      ),
    );
    const erro = (await ghl.gravarCampos("ct1", []).catch((e: unknown) => e)) as ErroGhl;
    expect(erro).toBeInstanceOf(ErroGhl);
    expect(erro.limiteDeTaxa).toBe(true);
    expect(erro.message).not.toContain("pit-token-de-teste");
  });
});

describe("regras de envio", () => {
  it("modo teste manda sempre para o contato de teste", () => {
    expect(destinoDoEnvio("teste", "cliente-real", "contato-ed")).toEqual({ contactId: "contato-ed", teste: true });
    expect(destinoDoEnvio(undefined, "cliente-real", "contato-ed").teste).toBe(true);
  });
  it("modo teste sem contato de teste bloqueia", () => {
    expect(() => destinoDoEnvio("teste", "cliente-real", "")).toThrow(/bloqueado/);
  });
  it("produção vai para o cliente", () => {
    expect(destinoDoEnvio("producao", "cliente-real", "contato-ed")).toEqual({
      contactId: "cliente-real",
      teste: false,
    });
    expect(() => destinoDoEnvio("producao", null, "x")).toThrow(/ghl_contact_id/);
  });
  it("link do WhatsApp com DDI e texto codificado", () => {
    expect(linkWhatsapp("(12) 99999-0000", "Olá & tchau\nlinha 2")).toBe(
      "https://wa.me/5512999990000?text=Ol%C3%A1%20%26%20tchau%0Alinha%202",
    );
    expect(linkWhatsapp("+55 12 99999-0000", "x")).toBe("https://wa.me/5512999990000?text=x");
  });
});

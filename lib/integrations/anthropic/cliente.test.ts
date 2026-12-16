import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import { SaidaIaResumo, validarTextoIa } from "@/lib/ia/resumo";
import { ErroIa, gerarEstruturado } from "./cliente";

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// fetch resolvido a cada chamada, para o simulador interceptar (o SDK guarda o fetch ao ser criado)
const api = new Anthropic({ apiKey: "sk-ant-teste", maxRetries: 0, fetch: (...a) => globalThis.fetch(...a) });
const dados = {
  nomeFantasia: "Portes",
  dataRef: "2026-12-16",
  horaGeracao: 18,
  feitos: [],
  investimento: 48.2,
  leads: 6,
  cpl: 8.03,
  melhorAnuncio: null,
};

function resposta(json: unknown) {
  return HttpResponse.json({
    id: "msg_1",
    type: "message",
    role: "assistant",
    model: "claude-sonnet-5-5",
    content: [{ type: "text", text: JSON.stringify(json) }],
    stop_reason: "end_turn",
    stop_sequence: null,
    usage: { input_tokens: 100, output_tokens: 20 },
  });
}

describe("gerarEstruturado", () => {
  it("refaz com o erro no contexto quando a validação recusa, e aceita a segunda", async () => {
    const corpos: { messages: { content: string }[]; output_config?: unknown }[] = [];
    server.use(
      http.post("https://api.anthropic.com/v1/messages", async ({ request }) => {
        corpos.push((await request.json()) as never);
        return corpos.length === 1
          ? resposta({ feitos_extra: [], proximo_passo: "Vamos chegar a 30 leads amanhã." })
          : resposta({ feitos_extra: [], proximo_passo: "Acompanhar os anúncios novos por 48h." });
      }),
    );
    const saida = await gerarEstruturado({
      tipo: "resumo",
      sistema: "sistema",
      entrada: "{}",
      esquema: SaidaIaResumo,
      validar: (s) => validarTextoIa(s, dados),
      anthropic: api,
    });
    expect(saida.proximo_passo).toBe("Acompanhar os anúncios novos por 48h.");
    expect(corpos).toHaveLength(2);
    expect(corpos[0]!.output_config).toBeDefined();
    expect(JSON.stringify(corpos[1]!.messages)).toContain("não escreva números");
  });

  it("depois de 2 falhas lança ErroIa", async () => {
    server.use(http.post("https://api.anthropic.com/v1/messages", () => resposta({ errado: true })));
    await expect(
      gerarEstruturado({ tipo: "resumo", sistema: "s", entrada: "{}", esquema: SaidaIaResumo, anthropic: api }),
    ).rejects.toBeInstanceOf(ErroIa);
  });
});

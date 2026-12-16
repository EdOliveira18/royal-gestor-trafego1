import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { contarLeads } from "@/lib/domain/metricas";
import { criarClienteMeta, ErroMeta, lerExtraData } from "./cliente";

const G = "https://graph.facebook.com/v27.0";
const server = setupServer();
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const meta = criarClienteMeta({ token: "EAA-token-de-teste-1234567890abcdef", versao: "v27.0" });

describe("cliente Meta (leitura)", () => {
  it("manda o token no cabeçalho e nunca na URL", async () => {
    let auth = "";
    let urlVista = "";
    server.use(
      http.get(`${G}/act_1`, ({ request }) => {
        auth = request.headers.get("authorization") ?? "";
        urlVista = request.url;
        return HttpResponse.json({
          id: "act_1",
          name: "CA - Portes",
          account_status: 1,
          currency: "BRL",
          timezone_name: "America/Sao_Paulo",
          amount_spent: "123456",
          is_prepay_account: true,
        });
      }),
    );
    const conta = await meta.obterConta("act_1");
    expect(conta).toMatchObject({ name: "CA - Portes", account_status: 1, amount_spent: 123456 });
    expect(auth).toBe("Bearer EAA-token-de-teste-1234567890abcdef");
    expect(urlVista).not.toContain("access_token");
  });

  it("junta contas de cliente e próprias da BM, sem duplicar, seguindo a paginação", async () => {
    server.use(
      http.get(`${G}/123/client_ad_accounts`, ({ request }) => {
        const pagina = new URL(request.url).searchParams.get("after");
        return pagina
          ? HttpResponse.json({ data: [{ id: "act_3", name: "Zimmari" }] })
          : HttpResponse.json({
              data: [{ id: "act_1", name: "Portes" }],
              paging: { next: `${G}/123/client_ad_accounts?after=x&fields=name,account_status` },
            });
      }),
      http.get(`${G}/123/owned_ad_accounts`, () =>
        HttpResponse.json({
          data: [
            { id: "act_1", name: "Portes" },
            { id: "act_9", name: "Royal" },
          ],
        }),
      ),
    );
    const contas = await meta.listarContasDaBm("123");
    expect(contas.map((c) => c.id).sort()).toEqual(["act_1", "act_3", "act_9"]);
  });

  it("lê insights por anúncio e os leads saem do contarLeads", async () => {
    server.use(
      http.get(`${G}/act_1/insights`, ({ request }) => {
        const p = new URL(request.url).searchParams;
        expect(p.get("level")).toBe("ad");
        expect(p.get("date_preset")).toBe("today");
        return HttpResponse.json({
          data: [
            {
              date_start: "2026-12-16",
              date_stop: "2026-12-16",
              ad_id: "9",
              ad_name: "PORTES | VIDEO | COZINHA | V1",
              spend: "48.20",
              impressions: "3100",
              reach: "2500",
              clicks: "61",
              actions: [
                { action_type: "lead", value: "6" },
                { action_type: "onsite_conversion.lead_grouped", value: "6" },
              ],
            },
          ],
        });
      }),
    );
    const [linha] = await meta.insights("act_1", "ad", { preset: "today" });
    expect(linha!.spend).toBe(48.2);
    expect(contarLeads(linha!.actions)).toBe(6);
  });

  it("período personalizado vira time_range", async () => {
    server.use(
      http.get(`${G}/act_1/insights`, ({ request }) => {
        expect(JSON.parse(new URL(request.url).searchParams.get("time_range")!)).toEqual({
          since: "2026-12-01",
          until: "2026-12-15",
        });
        expect(new URL(request.url).searchParams.get("time_increment")).toBe("1");
        return HttpResponse.json({ data: [] });
      }),
    );
    expect(await meta.insights("act_1", "account", { desde: "2026-12-01", ate: "2026-12-15" }, true)).toEqual([]);
  });

  it("limite de taxa vira ErroMeta marcado para backoff", async () => {
    server.use(
      http.get(`${G}/act_1/ads`, () =>
        HttpResponse.json({ error: { message: "User request limit reached", code: 17 } }, { status: 400 }),
      ),
    );
    const erro = await meta.listarAnuncios("act_1").catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ErroMeta);
    expect(erro).toMatchObject({ limiteDeTaxa: true, tokenInvalido: false, codigo: 17 });
  });

  it("token inválido é identificado e o token não aparece na mensagem", async () => {
    server.use(
      http.get(`${G}/act_1`, () =>
        HttpResponse.json(
          {
            error: { message: "Error validating access token: EAA-token-de-teste-1234567890abcdef expired", code: 190 },
          },
          { status: 401 },
        ),
      ),
    );
    const erro = (await meta.obterConta("act_1").catch((e: unknown) => e)) as ErroMeta;
    expect(erro.tokenInvalido).toBe(true);
    expect(erro.message).not.toContain("EAA-token-de-teste");
  });

  it("resposta fora do formato é rejeitada", async () => {
    server.use(http.get(`${G}/act_1`, () => HttpResponse.json({ id: "act_1" })));
    await expect(meta.obterConta("act_1")).rejects.toThrow(/fora do formato/);
  });

  it("histórico de alterações com extra_data", async () => {
    server.use(
      http.get(`${G}/act_1/activities`, () =>
        HttpResponse.json({
          data: [
            {
              event_time: "2026-12-16T13:00:00+0000",
              event_type: "update_ad_run_status",
              object_name: "PORTES | VIDEO | SALA | V1",
              extra_data: '{"old_value":"ACTIVE","new_value":"PAUSED"}',
            },
          ],
        }),
      ),
    );
    const [a] = await meta.atividades("act_1", 1797400000, 1797430000);
    expect(lerExtraData(a!.extra_data)).toEqual({ old_value: "ACTIVE", new_value: "PAUSED" });
    expect(lerExtraData("não é json")).toBeNull();
  });
});

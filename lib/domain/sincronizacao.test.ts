import { describe, expect, it } from "vitest";
import { anuncioComProblema, deveriaRodar, eventoDaAtividade, linhaDeMetrica } from "./sincronizacao";

describe("conversão de insights", () => {
  it("monta a linha de métrica do anúncio com leads e CPL", () => {
    const l = linhaDeMetrica(
      "c1",
      "ad",
      {
        date_start: "2026-12-16",
        ad_id: "9",
        ad_name: "PORTES | VIDEO | COZINHA | V1",
        spend: 48.204,
        impressions: 3100,
        reach: 2500,
        clicks: 61,
        actions: [{ action_type: "onsite_conversion.lead_grouped", value: "6" }],
      },
      "act_1",
    );
    expect(l).toMatchObject({ objeto_id: "9", investimento: 48.2, leads: 6, cpl: 8.03, data: "2026-12-16" });
  });
  it("linha da conta usa o id da conta", () => {
    const l = linhaDeMetrica(
      "c1",
      "conta",
      { date_start: "2026-12-16", spend: 0, impressions: 0, reach: 0, clicks: 0 },
      "act_1",
    );
    expect(l).toMatchObject({ objeto_id: "act_1", leads: 0, cpl: null, objeto_nome: null });
  });
});

describe("atividades e status", () => {
  it("lê o extra_data em JSON e tolera texto inválido", () => {
    expect(
      eventoDaAtividade({ event_time: "x", event_type: "update_ad_run_status", extra_data: '{"new_value":"PAUSED"}' })
        .extra,
    ).toEqual({ new_value: "PAUSED" });
    expect(eventoDaAtividade({ event_time: "x", event_type: "a", extra_data: "{oops" }).extra).toBeNull();
  });
  it("deveria rodar e anúncio com problema", () => {
    expect(deveriaRodar([{ effective_status: "PAUSED" }, { effective_status: "ACTIVE" }])).toBe(true);
    expect(deveriaRodar([{ effective_status: "PAUSED" }])).toBe(false);
    expect(anuncioComProblema({ effective_status: "ACTIVE", issues_info: [{ error_code: 1 }] })).toBe(true);
    expect(anuncioComProblema({ effective_status: "DISAPPROVED" })).toBe(true);
    expect(anuncioComProblema({ effective_status: "ACTIVE", issues_info: [] })).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { agendamentoAutorizado } from "./cron";

const segredo = "0123456789abcdef0123";

describe("agendamentoAutorizado", () => {
  it("aceita o Bearer correto", () => {
    expect(agendamentoAutorizado(`Bearer ${segredo}`, segredo)).toBe(true);
  });
  it("recusa cabeçalho errado, ausente ou segredo fraco", () => {
    expect(agendamentoAutorizado(`Bearer errado`, segredo)).toBe(false);
    expect(agendamentoAutorizado(null, segredo)).toBe(false);
    expect(agendamentoAutorizado("Bearer curto", "curto")).toBe(false);
    expect(agendamentoAutorizado(`Bearer ${segredo}`, undefined)).toBe(false);
  });
});

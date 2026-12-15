import { describe, expect, it } from "vitest";
import { z } from "zod";
import { atrasoMs } from "./backoff";
import { definirJob, ErroDefinitivo, type Job, type RepositorioFila } from "./tipos";
import { executarCiclo } from "./worker";

function repoFalso(jobs: Job[]) {
  const eventos: { acao: string; id: string; detalhe?: unknown }[] = [];
  const repo: RepositorioFila = {
    reservar: async () => jobs,
    concluir: async (id, r) => void eventos.push({ acao: "concluir", id, detalhe: r }),
    reagendar: async (id, e, q) => void eventos.push({ acao: "reagendar", id, detalhe: { e, q } }),
    falhar: async (id, e) => void eventos.push({ acao: "falhar", id, detalhe: e }),
  };
  return { repo, eventos };
}

const job = (p: Partial<Job>): Job => ({
  id: "j1",
  tipo: "ok",
  payload: { n: 1 },
  tentativas: 1,
  max_tentativas: 3,
  chave_idempotencia: "c",
  ...p,
});

const registro = {
  ok: definirJob({ esquema: z.object({ n: z.number() }), executar: async (p) => ({ dobro: p.n * 2 }) }),
  instavel: definirJob({
    esquema: z.object({}),
    executar: async () => {
      throw new Error("Meta devolveu limite de taxa; access_token=abc");
    },
  }),
  definitivo: definirJob({
    esquema: z.object({}),
    executar: async () => {
      throw new ErroDefinitivo("permissão negada");
    },
  }),
};

describe("backoff", () => {
  it("dobra a cada tentativa até 1h", () => {
    expect(atrasoMs(1)).toBe(30_000);
    expect(atrasoMs(2)).toBe(60_000);
    expect(atrasoMs(3)).toBe(120_000);
    expect(atrasoMs(50)).toBe(3_600_000);
  });
});

describe("worker", () => {
  it("conclui job válido", async () => {
    const { repo, eventos } = repoFalso([job({})]);
    const r = await executarCiclo(repo, registro);
    expect(r).toEqual({ processados: 1, concluidos: 1, reagendados: 0, falhos: 0 });
    expect(eventos[0]).toEqual({ acao: "concluir", id: "j1", detalhe: { dobro: 2 } });
  });

  it("reagenda erro temporário com backoff", async () => {
    const agora = new Date("2026-12-15T12:00:00Z");
    const { repo, eventos } = repoFalso([job({ tipo: "instavel", payload: {}, tentativas: 2 })]);
    await executarCiclo(repo, registro, { agora: () => agora });
    const ev = eventos[0]!;
    expect(ev.acao).toBe("reagendar");
    const { q } = ev.detalhe as { q: Date };
    expect(q.getTime() - agora.getTime()).toBe(60_000);
  });

  it("não grava token no erro", async () => {
    const { repo, eventos } = repoFalso([job({ tipo: "instavel", payload: {} })]);
    await executarCiclo(repo, registro);
    expect(JSON.stringify(eventos)).toContain("limite de taxa");
    expect(JSON.stringify(eventos)).not.toContain("abc");
  });

  it("falha de vez depois de max_tentativas", async () => {
    const { repo, eventos } = repoFalso([job({ tipo: "instavel", payload: {}, tentativas: 3, max_tentativas: 3 })]);
    const r = await executarCiclo(repo, registro);
    expect(r.falhos).toBe(1);
    expect(eventos[0]!.acao).toBe("falhar");
  });

  it("erro definitivo, tipo desconhecido e payload inválido não são repetidos", async () => {
    const { repo, eventos } = repoFalso([
      job({ id: "a", tipo: "definitivo", payload: {} }),
      job({ id: "b", tipo: "nao_existe" }),
      job({ id: "c", tipo: "ok", payload: { n: "texto" } }),
    ]);
    const r = await executarCiclo(repo, registro);
    expect(r.falhos).toBe(3);
    expect(eventos.map((e) => e.acao)).toEqual(["falhar", "falhar", "falhar"]);
  });

  it("devolve para a fila quando o ciclo fica sem tempo", async () => {
    const { repo, eventos } = repoFalso([job({ id: "a" }), job({ id: "b" })]);
    const r = await executarCiclo(repo, registro, { prazoMs: -1 });
    expect(r.processados).toBe(0);
    expect(eventos.every((e) => e.acao === "reagendar")).toBe(true);
  });
});

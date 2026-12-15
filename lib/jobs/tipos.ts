import type { z } from "zod";

export type Job = {
  id: string;
  tipo: string;
  payload: unknown;
  tentativas: number;
  max_tentativas: number;
  chave_idempotencia: string;
};

/** Erro que não adianta repetir (ex.: payload inválido, permissão negada). */
export class ErroDefinitivo extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = "ErroDefinitivo";
  }
}

export type DefinicaoJob = {
  esquema: z.ZodType;
  executar: (payload: unknown, job: Job) => Promise<unknown>;
};

/** Define um job com payload tipado pelo esquema zod (o worker valida antes de executar). */
export function definirJob<S extends z.ZodType>(def: {
  esquema: S;
  executar: (payload: z.infer<S>, job: Job) => Promise<unknown>;
}): DefinicaoJob {
  return def as unknown as DefinicaoJob;
}

/** Acesso ao banco usado pelo worker (injetado para facilitar os testes). */
export type RepositorioFila = {
  reservar(limite: number, travaSegundos: number): Promise<Job[]>;
  concluir(id: string, resultado: unknown): Promise<void>;
  reagendar(id: string, erro: string, quando: Date): Promise<void>;
  falhar(id: string, erro: string): Promise<void>;
};

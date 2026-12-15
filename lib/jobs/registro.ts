import { z } from "zod";
import { definirJob, type DefinicaoJob } from "./tipos";

/**
 * Registro de todos os tipos de job. Cada fase acrescenta os seus
 * (ex.: meta.criar_campanha, ghl.enviar_resumo, clickup.criar_tarefa).
 */
export const REGISTRO_JOBS: Record<string, DefinicaoJob> = {
  "sistema.teste": definirJob({
    esquema: z.object({ mensagem: z.string().max(200) }),
    executar: async (payload) => ({ eco: payload.mensagem }),
  }),
};

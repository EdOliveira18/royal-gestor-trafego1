import { z } from "zod";
import { enviarMensagem } from "@/lib/servicos/envio-mensagens";
import { criarClienteAdmin } from "@/lib/supabase/admin";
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
  /** Envia uma mensagem aprovada ao cliente pelo workflow do GHL (seção 8.4). */
  "ghl.enviar_mensagem": definirJob({
    esquema: z.object({ mensagemId: z.string().uuid() }),
    executar: async (payload) => enviarMensagem(criarClienteAdmin(), payload.mensagemId),
  }),
};

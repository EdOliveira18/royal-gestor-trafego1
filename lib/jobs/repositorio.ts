import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Job, RepositorioFila } from "./tipos";

/** Implementação da fila sobre o Supabase (service role). */
export function repositorioSupabase(db: SupabaseClient): RepositorioFila {
  return {
    async reservar(limite, travaSegundos) {
      const { data, error } = await db.rpc("reservar_jobs", { p_limite: limite, p_trava_segundos: travaSegundos });
      if (error) throw new Error(`reservar_jobs: ${error.message}`);
      return (data ?? []) as Job[];
    },
    async concluir(id, resultado) {
      const { error } = await db
        .from("jobs")
        .update({ status: "concluido", resultado, erro: null, travado_ate: null })
        .eq("id", id);
      if (error) throw new Error(`concluir job: ${error.message}`);
    },
    async reagendar(id, erro, quando) {
      const { error } = await db
        .from("jobs")
        .update({ status: "pendente", erro, proxima_execucao: quando.toISOString(), travado_ate: null })
        .eq("id", id);
      if (error) throw new Error(`reagendar job: ${error.message}`);
    },
    async falhar(id, erro) {
      const { error } = await db.from("jobs").update({ status: "falhou", erro, travado_ate: null }).eq("id", id);
      if (error) throw new Error(`falhar job: ${error.message}`);
    },
  };
}

/** Enfileira de forma idempotente (mesma chave = mesmo job). */
export async function enfileirar(
  db: SupabaseClient,
  tipo: string,
  payload: unknown,
  chave: string,
  opcoes: { maxTentativas?: number; executarEm?: Date } = {},
): Promise<string> {
  const { data, error } = await db.rpc("enfileirar_job", {
    p_tipo: tipo,
    p_payload: payload,
    p_chave: chave,
    p_max_tentativas: opcoes.maxTentativas ?? 5,
    p_executar_em: (opcoes.executarEm ?? new Date()).toISOString(),
  });
  if (error) throw new Error(`enfileirar_job: ${error.message}`);
  return data as string;
}

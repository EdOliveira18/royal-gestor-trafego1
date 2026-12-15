import "server-only";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { semSegredos } from "@/lib/segredos";

export async function registrarAuditoria(registro: {
  usuarioId: string | null;
  acao: string;
  entidade: string;
  entidadeId?: string | null;
  antes?: unknown;
  depois?: unknown;
  contexto?: unknown;
}) {
  const { error } = await criarClienteAdmin()
    .from("auditoria")
    .insert({
      usuario_id: registro.usuarioId,
      acao: registro.acao,
      entidade: registro.entidade,
      entidade_id: registro.entidadeId ?? null,
      antes: semSegredos(registro.antes ?? null),
      depois: semSegredos(registro.depois ?? null),
      contexto: semSegredos(registro.contexto ?? null),
    });
  if (error) throw new Error(`Falha ao gravar auditoria: ${error.message}`);
}

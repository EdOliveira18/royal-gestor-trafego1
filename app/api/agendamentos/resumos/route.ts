import { agendamentoAutorizado } from "@/lib/cron";
import { REGISTRO_JOBS } from "@/lib/jobs/registro";
import { repositorioSupabase } from "@/lib/jobs/repositorio";
import { executarCiclo } from "@/lib/jobs/worker";
import { redigirTexto } from "@/lib/segredos";
import { alertarPendentes, filaDeEnvioDoDia, gerarRascunhosDoDia } from "@/lib/servicos/resumos";
import { criarClienteAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Rotinas do resumo diário (seção 11), escolhidas por ?etapa=:
 * gerar (18h) · enviar (18h30 até 20h30) · pendentes (20h)
 */
export async function GET(request: Request) {
  if (!agendamentoAutorizado(request.headers.get("authorization")))
    return new Response("Não autorizado", { status: 401 });
  const etapa = new URL(request.url).searchParams.get("etapa") ?? "gerar";
  const db = criarClienteAdmin();
  try {
    if (etapa === "gerar") return Response.json(await gerarRascunhosDoDia(db));
    if (etapa === "enviar") {
      const fila = await filaDeEnvioDoDia(db);
      const ciclo = await executarCiclo(repositorioSupabase(db), REGISTRO_JOBS, { limite: 50, prazoMs: 100_000 });
      return Response.json({ ...fila, ...ciclo });
    }
    if (etapa === "pendentes") return Response.json(await alertarPendentes(db));
    return new Response("Etapa inválida", { status: 400 });
  } catch (e) {
    return Response.json({ erro: redigirTexto((e as Error).message) }, { status: 500 });
  }
}

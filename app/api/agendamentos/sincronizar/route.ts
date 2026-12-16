import { agendamentoAutorizado } from "@/lib/cron";
import { redigirTexto } from "@/lib/segredos";
import { sincronizarTodas } from "@/lib/servicos/sincronizacao";
import { criarClienteAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Sincronização de hora em hora (7h às 22h) e fechamento de D-1 (3h). Só leitura na Meta. */
export async function GET(request: Request) {
  if (!agendamentoAutorizado(request.headers.get("authorization")))
    return new Response("Não autorizado", { status: 401 });
  try {
    return Response.json(await sincronizarTodas(criarClienteAdmin()));
  } catch (e) {
    return Response.json({ erro: redigirTexto((e as Error).message) }, { status: 500 });
  }
}

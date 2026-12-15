import { agendamentoAutorizado } from "@/lib/cron";
import { REGISTRO_JOBS } from "@/lib/jobs/registro";
import { repositorioSupabase } from "@/lib/jobs/repositorio";
import { executarCiclo } from "@/lib/jobs/worker";
import { redigirTexto } from "@/lib/segredos";
import { criarClienteAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Worker da fila de jobs. Agendado a cada minuto (vercel.json, Schedules). */
export async function GET(request: Request) {
  if (!agendamentoAutorizado(request.headers.get("authorization"))) {
    return new Response("Não autorizado", { status: 401 });
  }
  const db = criarClienteAdmin();
  try {
    const resultado = await executarCiclo(repositorioSupabase(db), REGISTRO_JOBS, { prazoMs: 45_000 });
    // Batimento do worker: alimenta a tela de saúde e mantém o banco ativo
    await db.from("configuracoes").upsert(
      {
        chave: "saude.worker",
        valor: { ultimo_ciclo: new Date().toISOString(), ...resultado },
        descricao: "Último ciclo do worker (gravado pelo sistema)",
      },
      { onConflict: "chave" },
    );
    return Response.json(resultado);
  } catch (erro) {
    const mensagem = redigirTexto(erro instanceof Error ? erro.message : String(erro));
    console.error("[worker]", mensagem);
    return Response.json({ erro: mensagem }, { status: 500 });
  }
}

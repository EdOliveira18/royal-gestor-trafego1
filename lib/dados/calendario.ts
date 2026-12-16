import "server-only";
import { format } from "date-fns";
import { dataNoFuso } from "@/lib/domain/agenda";
import { eventosPorDia, gradeDoMes } from "@/lib/domain/calendario";
import { criarClienteServidor } from "@/lib/supabase/server";

/** Eventos do mês para a visão de calendário (RLS: cada papel vê só os seus clientes). */
export async function calendarioDoMes(ano: number, mes: number, gestor?: string) {
  const supabase = await criarClienteServidor();
  const grade = gradeDoMes(ano, mes);
  const de = grade[0]![0]!.data;
  const ate = grade.at(-1)!.at(-1)!.data;

  let qc = supabase
    .from("clientes")
    .select("id, nome_fantasia, status, data_inicio, data_proxima_reuniao_mensal, gestor_trafego_id");
  if (gestor) qc = qc.eq("gestor_trafego_id", gestor);
  const [{ data: clientes }, { data: reunioes }, { data: pedidos }, { data: slas }] = await Promise.all([
    qc,
    supabase.from("reunioes").select("cliente_id, data, tipo").gte("data", de).lte("data", `${ate}T23:59:59`),
    supabase
      .from("pedidos_criativo")
      .select("cliente_id, prazo, status, formato, quantidade")
      .gte("prazo", de)
      .lte("prazo", ate),
    supabase.from("configuracoes").select("valor").eq("chave", "slas").maybeSingle(),
  ]);
  const ids = new Set((clientes ?? []).map((c) => c.id));
  const eventos = eventosPorDia({
    hoje: dataNoFuso(new Date()),
    onboardingMaxDias: (slas?.valor as { onboarding_max_dias?: number } | null)?.onboarding_max_dias ?? 10,
    clientes: (clientes ?? []).map((c) => ({ ...c, nome: c.nome_fantasia })),
    reunioes: (reunioes ?? []).filter((r) => ids.has(r.cliente_id)),
    pedidos: (pedidos ?? []).filter((p) => ids.has(p.cliente_id)),
  });
  const semData = (clientes ?? [])
    .filter((c) => c.status === "ativo" && !c.data_proxima_reuniao_mensal)
    .map((c) => ({ id: c.id, nome: c.nome_fantasia }));
  return { grade, eventos, semData, titulo: format(new Date(ano, mes - 1, 1), "MM/yyyy") };
}

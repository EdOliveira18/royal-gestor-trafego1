"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { registrarAuditoria } from "@/lib/auditoria";
import { exigirPerfil } from "@/lib/auth";
import { umaLinha } from "@/lib/domain/resumo";
import { REGISTRO_JOBS } from "@/lib/jobs/registro";
import { enfileirar, repositorioSupabase } from "@/lib/jobs/repositorio";
import { executarCiclo } from "@/lib/jobs/worker";
import { gerarRascunhosDoDia } from "@/lib/servicos/resumos";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarClienteServidor } from "@/lib/supabase/server";

const id = (form: FormData) => z.string().uuid().parse(form.get("id"));

function atualizar() {
  revalidatePath("/resumos");
  revalidatePath("/");
}

/** Gera agora os rascunhos (no Pro isso roda sozinho às 18h). */
export async function gerarAgora() {
  const perfil = await exigirPerfil(["admin", "gestor_trafego"]);
  await gerarRascunhosDoDia(
    criarClienteAdmin(),
    new Date(),
    perfil.papel === "gestor_trafego" ? { gestorId: perfil.id } : {},
  );
  atualizar();
}

/** Edição do gestor: a versão compacta acompanha o texto editado. */
export async function salvarTexto(form: FormData) {
  await exigirPerfil(["admin", "gestor_trafego"]);
  const texto = z.string().trim().min(10).max(4000).parse(form.get("texto"));
  const supabase = await criarClienteServidor(); // RLS: só o gestor do cliente edita
  const linha = umaLinha(texto);
  await supabase
    .from("mensagens_cliente")
    .update({ texto_whatsapp: texto, texto_compacto: linha.length > 900 ? `${linha.slice(0, 899).trimEnd()}…` : linha })
    .eq("id", id(form))
    .in("status", ["rascunho", "erro"]);
  atualizar();
}

async function aprovarEEnfileirar(ids: string[], usuarioId: string) {
  const supabase = await criarClienteServidor();
  const { data: aprovadas } = await supabase
    .from("mensagens_cliente")
    .update({ status: "aprovado", aprovado_por: usuarioId, erro: null })
    .in("id", ids)
    .in("status", ["rascunho", "erro"])
    .select("id");
  const admin = criarClienteAdmin();
  for (const m of aprovadas ?? []) {
    await enfileirar(admin, "ghl.enviar_mensagem", { mensagemId: m.id }, `enviar:${m.id}`, { maxTentativas: 3 });
    await registrarAuditoria({ usuarioId, acao: "mensagem.aprovar", entidade: "mensagens_cliente", entidadeId: m.id });
  }
  // Com o worker diário do plano Hobby, processa a fila já, sem esperar o agendamento
  await executarCiclo(repositorioSupabase(admin), REGISTRO_JOBS, { limite: 25, prazoMs: 40_000 });
  return aprovadas?.length ?? 0;
}

export async function aprovar(form: FormData) {
  const perfil = await exigirPerfil(["admin", "gestor_trafego"]);
  await aprovarEEnfileirar([id(form)], perfil.id);
  atualizar();
}

export async function aprovarSelecionados(form: FormData) {
  const perfil = await exigirPerfil(["admin", "gestor_trafego"]);
  const ids = form.getAll("ids").map((v) => z.string().uuid().parse(v));
  if (ids.length) await aprovarEEnfileirar(ids, perfil.id);
  atualizar();
}

export async function pularHoje(form: FormData) {
  const perfil = await exigirPerfil(["admin", "gestor_trafego"]);
  const supabase = await criarClienteServidor();
  await supabase
    .from("mensagens_cliente")
    .update({ status: "descartado", erro: "Pulado pelo gestor." })
    .eq("id", id(form))
    .in("status", ["rascunho", "erro"]);
  await registrarAuditoria({
    usuarioId: perfil.id,
    acao: "mensagem.pular",
    entidade: "mensagens_cliente",
    entidadeId: id(form),
  }).catch(() => undefined);
  atualizar();
}

/** Plano B: o gestor mandou pelo próprio WhatsApp. */
export async function marcarEnviadoManual(form: FormData) {
  const perfil = await exigirPerfil(["admin", "gestor_trafego"]);
  const supabase = await criarClienteServidor();
  await supabase
    .from("mensagens_cliente")
    .update({ status: "enviado_manual", enviado_em: new Date().toISOString(), canal: "wa.me", aprovado_por: perfil.id })
    .eq("id", id(form))
    .neq("status", "enviado");
  await registrarAuditoria({
    usuarioId: perfil.id,
    acao: "mensagem.enviar_manual",
    entidade: "mensagens_cliente",
    entidadeId: id(form),
  }).catch(() => undefined);
  atualizar();
}

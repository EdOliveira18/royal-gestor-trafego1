import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { registrarAuditoria } from "@/lib/auditoria";
import { dentroDaJanelaDeEnvio } from "@/lib/domain/agenda";
import { criarClienteGhl, idDoCampo } from "@/lib/integrations/ghl/cliente";
import { CAMPOS_GHL, destinoDoEnvio } from "@/lib/integrations/ghl/envio";
import { ErroDefinitivo } from "@/lib/jobs/tipos";

const WORKFLOW_POR_TIPO = {
  resumo_diario: {
    env: "GHL_WORKFLOW_RESUMO_ID",
    campos: [CAMPOS_GHL.resumo_diario, CAMPOS_GHL.resumo_diario_compacto],
  },
  aviso_no_ar: { env: "GHL_WORKFLOW_AVISO_ID", campos: [CAMPOS_GHL.aviso_cliente] },
  relatorio_semanal: { env: "GHL_WORKFLOW_RELATORIO_ID", campos: [CAMPOS_GHL.relatorio_semanal] },
} as const;

/**
 * Envia UMA mensagem ao cliente pelo GHL (job "ghl.enviar_mensagem").
 * Idempotente: se já foi enviada, não faz nada. Fora da janela de 8h às 20h30, não envia
 * (o resumo diário vira "descartado", com registro).
 */
export async function enviarMensagem(db: SupabaseClient, mensagemId: string, agora = new Date()) {
  const { data: msg, error } = await db
    .from("mensagens_cliente")
    .select("id, tipo, status, texto_whatsapp, texto_compacto, cliente_id, clientes(ghl_contact_id, codigo)")
    .eq("id", mensagemId)
    .single();
  if (error || !msg) throw new ErroDefinitivo(`Mensagem ${mensagemId} não encontrada.`);
  if (msg.status === "enviado" || msg.status === "enviado_manual") return { jaEnviada: true };
  if (msg.status !== "aprovado") throw new ErroDefinitivo(`Mensagem não está aprovada (status ${msg.status}).`);

  if (!dentroDaJanelaDeEnvio(agora)) {
    if (msg.tipo === "resumo_diario") {
      await db
        .from("mensagens_cliente")
        .update({ status: "descartado", erro: "Fora da janela de envio (8h às 20h30)." })
        .eq("id", msg.id);
      return { descartada: true };
    }
    throw new Error("Fora da janela de envio; tenta de novo mais tarde.");
  }

  const config = WORKFLOW_POR_TIPO[msg.tipo as keyof typeof WORKFLOW_POR_TIPO];
  const workflowId = process.env[config.env];
  const token = process.env.GHL_TOKEN;
  const locationId = process.env.GHL_LOCATION_ID;
  if (!workflowId || !token || !locationId)
    throw new ErroDefinitivo(`GHL não configurado (${config.env}, GHL_TOKEN, GHL_LOCATION_ID).`);

  const cliente = msg.clientes as unknown as { ghl_contact_id: string | null; codigo: string } | null;
  let destino;
  try {
    destino = destinoDoEnvio(process.env.MODO_ENVIO, cliente?.ghl_contact_id, process.env.CONTATO_TESTE_GHL_ID);
  } catch (e) {
    throw new ErroDefinitivo((e as Error).message);
  }

  const ghl = criarClienteGhl({ token, versao: process.env.GHL_API_VERSION });
  const campos = await ghl.listarCamposPersonalizados(locationId);
  const textos = [msg.texto_whatsapp ?? "", msg.texto_compacto ?? ""];
  await ghl.gravarCampos(
    destino.contactId,
    config.campos.map((chave, i) => ({ id: idDoCampo(campos, chave), field_value: textos[i] ?? textos[0]! })),
  );
  await ghl.adicionarAoWorkflow(destino.contactId, workflowId);

  await db
    .from("mensagens_cliente")
    .update({
      status: "enviado",
      enviado_em: agora.toISOString(),
      canal: destino.teste ? "ghl_teste" : "ghl",
      erro: null,
    })
    .eq("id", msg.id);
  await registrarAuditoria({
    usuarioId: null,
    acao: "mensagem.enviar",
    entidade: "mensagens_cliente",
    entidadeId: msg.id,
    contexto: { tipo: msg.tipo, cliente: cliente?.codigo, modo: destino.teste ? "teste" : "producao", workflowId },
  });
  return { enviada: true, teste: destino.teste };
}

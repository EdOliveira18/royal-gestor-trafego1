/**
 * Regras de envio ao cliente (regra 0.2.4 e seção 8.4). Funções puras.
 */

export type ModoEnvio = "teste" | "producao";

/**
 * Para quem a mensagem vai DE VERDADE. Em modo teste, sempre para o contato de teste,
 * qualquer que seja o cliente. Sem contato de teste configurado, não envia (erro).
 */
export function destinoDoEnvio(
  modo: ModoEnvio | string | undefined,
  contatoCliente: string | null | undefined,
  contatoTeste: string | null | undefined,
): { contactId: string; teste: boolean } {
  if (modo !== "producao") {
    if (!contatoTeste) throw new Error("MODO_ENVIO=teste e CONTATO_TESTE_GHL_ID não configurado: envio bloqueado.");
    return { contactId: contatoTeste, teste: true };
  }
  if (!contatoCliente) throw new Error("Cliente sem contato no GHL (ghl_contact_id).");
  return { contactId: contatoCliente, teste: false };
}

/** Plano B (seção 8.4): link do WhatsApp com o texto pronto, para o gestor enviar do próprio celular. */
export function linkWhatsapp(telefone: string, texto: string): string {
  let digitos = telefone.replace(/\D/g, "");
  if (digitos.length === 10 || digitos.length === 11) digitos = `55${digitos}`; // número brasileiro sem DDI
  return `https://wa.me/${digitos}?text=${encodeURIComponent(texto)}`;
}

/** Campos personalizados do contato usados pelos workflows "Sistema | …" (seção 17.3). */
export const CAMPOS_GHL = {
  resumo_diario: "resumo_diario",
  resumo_diario_compacto: "resumo_diario_compacto",
  aviso_cliente: "aviso_cliente",
  relatorio_semanal: "relatorio_semanal",
  notificacao_equipe: "notificacao_equipe",
} as const;

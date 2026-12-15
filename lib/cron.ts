import { timingSafeEqual } from "node:crypto";

/**
 * Agendamentos da Vercel enviam `Authorization: Bearer <CRON_SECRET>`.
 * Sem segredo configurado (ou com menos de 16 caracteres), nada roda.
 */
export function agendamentoAutorizado(cabecalho: string | null, segredo = process.env.CRON_SECRET): boolean {
  if (!segredo || segredo.length < 16 || !cabecalho) return false;
  const esperado = Buffer.from(`Bearer ${segredo}`);
  const recebido = Buffer.from(cabecalho);
  return esperado.length === recebido.length && timingSafeEqual(esperado, recebido);
}

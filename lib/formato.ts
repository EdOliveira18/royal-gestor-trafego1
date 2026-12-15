import { formatInTimeZone } from "date-fns-tz";

export const FUSO_PADRAO = "America/Sao_Paulo";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** R$ 1.234,56 */
export function formatarBRL(valor: number): string {
  // Intl usa espaço não separável; normalizamos para espaço comum (texto de WhatsApp)
  return brl.format(valor).replace(/ /g, " ");
}

/** dd/mm/aaaa no fuso informado */
export function formatarData(data: Date | string, fuso = FUSO_PADRAO): string {
  return formatInTimeZone(typeof data === "string" ? new Date(data) : data, fuso, "dd/MM/yyyy");
}

/** dd/mm/aaaa HH:mm no fuso informado */
export function formatarDataHora(data: Date | string, fuso = FUSO_PADRAO): string {
  return formatInTimeZone(typeof data === "string" ? new Date(data) : data, fuso, "dd/MM/yyyy HH:mm");
}

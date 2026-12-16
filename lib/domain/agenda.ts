import { formatInTimeZone, toZonedTime } from "date-fns-tz";
import { FUSO_PADRAO } from "@/lib/formato";

/** Minutos desde a meia-noite de "HH:mm". */
function minutos(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

/**
 * Regra 14: mensagens ao cliente só saem entre 8h e 20h30 (America/Sao_Paulo).
 * O fim é inclusivo (20:30:59 ainda pode), qualquer horário depois disso não.
 */
export function dentroDaJanelaDeEnvio(
  agora: Date,
  janela: { inicio: string; fim: string } = { inicio: "08:00", fim: "20:30" },
  fuso = FUSO_PADRAO,
): boolean {
  const atual = minutos(formatInTimeZone(agora, fuso, "HH:mm"));
  return atual >= minutos(janela.inicio) && atual <= minutos(janela.fim);
}

/** Dia da semana no fuso (0 = domingo … 6 = sábado). */
export function diaDaSemana(agora: Date, fuso = FUSO_PADRAO): number {
  return toZonedTime(agora, fuso).getDay();
}

/** Regra 13: hoje é dia de resumo para este cliente? (padrão segunda a sexta) */
export function ehDiaDeResumo(
  agora: Date,
  diasCliente: number[] | null | undefined,
  padrao = [1, 2, 3, 4, 5],
): boolean {
  const dias = diasCliente?.length ? diasCliente : padrao;
  return dias.includes(diaDaSemana(agora));
}

/** Data "do dia" (aaaa-mm-dd) no fuso informado — a Meta corta o dia no fuso da conta. */
export function dataNoFuso(agora: Date, fuso = FUSO_PADRAO): string {
  return formatInTimeZone(agora, fuso, "yyyy-MM-dd");
}

/** Hora cheia no fuso, para o "(até as 18h)" do resumo. */
export function horaNoFuso(agora: Date, fuso = FUSO_PADRAO): number {
  return Number(formatInTimeZone(agora, fuso, "H"));
}

/** Backoff exponencial: 30s, 1min, 2min, 4min... até 1h. */
export function atrasoMs(tentativas: number, baseMs = 30_000, maxMs = 3_600_000): number {
  const n = Math.max(0, tentativas - 1);
  return Math.min(maxMs, baseMs * 2 ** n);
}

export function proximaExecucao(tentativas: number, agora = new Date(), baseMs?: number, maxMs?: number): Date {
  return new Date(agora.getTime() + atrasoMs(tentativas, baseMs, maxMs));
}

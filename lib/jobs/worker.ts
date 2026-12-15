import { redigirTexto } from "@/lib/segredos";
import { proximaExecucao } from "./backoff";
import { ErroDefinitivo, type DefinicaoJob, type Job, type RepositorioFila } from "./tipos";

export type ResultadoCiclo = { processados: number; concluidos: number; reagendados: number; falhos: number };

function mensagemDe(erro: unknown): string {
  const texto = erro instanceof Error ? erro.message : String(erro);
  return redigirTexto(texto).slice(0, 2000);
}

/**
 * Um ciclo do worker: reserva jobs prontos, executa um a um e registra o resultado.
 * Falha temporária volta para a fila com backoff exponencial; depois de max_tentativas vira "falhou".
 * O handler precisa ser idempotente: o mesmo job pode rodar de novo se o worker cair no meio.
 */
export async function executarCiclo(
  repo: RepositorioFila,
  registro: Record<string, DefinicaoJob>,
  opcoes: { limite?: number; travaSegundos?: number; agora?: () => Date; prazoMs?: number } = {},
): Promise<ResultadoCiclo> {
  const { limite = 10, travaSegundos = 240, agora = () => new Date(), prazoMs = 50_000 } = opcoes;
  const inicio = Date.now();
  const resultado: ResultadoCiclo = { processados: 0, concluidos: 0, reagendados: 0, falhos: 0 };
  const jobs = await repo.reservar(limite, travaSegundos);

  for (const job of jobs) {
    if (Date.now() - inicio > prazoMs) {
      // Sem tempo: devolve para a fila sem contar como erro do job
      await repo.reagendar(job.id, "Ciclo sem tempo; reagendado.", agora());
      continue;
    }
    resultado.processados++;
    try {
      const def = registro[job.tipo];
      if (!def) throw new ErroDefinitivo(`Tipo de job desconhecido: ${job.tipo}`);
      const payload = def.esquema.safeParse(job.payload);
      if (!payload.success) throw new ErroDefinitivo(`Payload inválido: ${payload.error.message}`);
      const saida = await def.executar(payload.data, job as Job);
      await repo.concluir(job.id, saida ?? null);
      resultado.concluidos++;
    } catch (erro) {
      const msg = mensagemDe(erro);
      if (erro instanceof ErroDefinitivo || job.tentativas >= job.max_tentativas) {
        await repo.falhar(job.id, msg);
        resultado.falhos++;
      } else {
        await repo.reagendar(job.id, msg, proximaExecucao(job.tentativas, agora()));
        resultado.reagendados++;
      }
    }
  }
  return resultado;
}

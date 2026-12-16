import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import { redigirTexto, semSegredos } from "@/lib/segredos";

/**
 * Chamada estruturada à API da Anthropic (seção 8.3): saída forçada por esquema (structured outputs),
 * validada com zod, 1 nova tentativa com o erro no contexto, timeout, e registro em execucoes_ia.
 * A IA nunca recebe ferramenta de escrita externa.
 */

export type TipoExecucaoIa = "plano" | "copy" | "plano_execucao" | "resumo" | "relatorio" | "pauta" | "feedback";

export class ErroIa extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = "ErroIa";
  }
}

let clienteCache: Anthropic | undefined;
function cliente(): Anthropic {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new ErroIa("ANTHROPIC_API_KEY não configurada.");
  clienteCache ??= new Anthropic({ apiKey, timeout: 60_000, maxRetries: 3 }); // o SDK faz backoff em 429/529
  return clienteCache;
}

export function iaDisponivel(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export async function gerarEstruturado<S extends z.ZodType>(opcoes: {
  tipo: TipoExecucaoIa;
  modelo?: "padrao" | "avancado";
  sistema: string;
  entrada: string;
  esquema: S;
  /** Validação extra depois do zod (ex.: verificador de números). Devolve a mensagem de erro ou null. */
  validar?: (saida: z.infer<S>) => string | null;
  maxTokens?: number;
  registro?: { db: SupabaseClient; clienteId?: string | null; disparadoPor?: string | null; resumoEntrada?: unknown };
  anthropic?: Anthropic;
}): Promise<z.infer<S>> {
  const modelo =
    opcoes.modelo === "avancado"
      ? process.env.ANTHROPIC_MODELO_AVANCADO || "claude-opus-5-5"
      : process.env.ANTHROPIC_MODELO_PADRAO || "claude-sonnet-5-5";
  const api = opcoes.anthropic ?? cliente();
  const inicio = Date.now();
  let tokensEntrada = 0;
  let tokensSaida = 0;
  let ultimoErro = "";
  let saida: z.infer<S> | null = null;

  for (let tentativa = 1; tentativa <= 2 && saida === null; tentativa++) {
    const mensagens: Anthropic.MessageParam[] = [{ role: "user", content: opcoes.entrada }];
    if (ultimoErro) {
      mensagens.push(
        { role: "assistant", content: "Entendido." },
        {
          role: "user",
          content: `A resposta anterior foi recusada pela validação: ${ultimoErro}. Corrija e responda de novo.`,
        },
      );
    }
    try {
      const r = await api.messages.parse({
        model: modelo,
        max_tokens: opcoes.maxTokens ?? 1024,
        // Prompt de sistema longo e fixo: cache de prompt
        system: [{ type: "text", text: opcoes.sistema, cache_control: { type: "ephemeral" } }],
        messages: mensagens,
        output_config: { format: zodOutputFormat(opcoes.esquema) },
      });
      tokensEntrada += r.usage.input_tokens;
      tokensSaida += r.usage.output_tokens;
      const parsed = r.parsed_output;
      const ok = opcoes.esquema.safeParse(parsed);
      if (!ok.success) {
        ultimoErro = `formato inválido (${ok.error.issues[0]?.path.join(".")}: ${ok.error.issues[0]?.message})`;
        continue;
      }
      const extra = opcoes.validar?.(ok.data as z.infer<S>) ?? null;
      if (extra) {
        ultimoErro = extra;
        continue;
      }
      saida = ok.data as z.infer<S>;
    } catch (e) {
      ultimoErro = redigirTexto((e as Error).message);
      if (tentativa === 2) break;
    }
  }

  if (opcoes.registro) {
    await opcoes.registro.db.from("execucoes_ia").insert({
      tipo: opcoes.tipo,
      cliente_id: opcoes.registro.clienteId ?? null,
      entrada: semSegredos(opcoes.registro.resumoEntrada ?? {}),
      saida: saida ?? null,
      modelo,
      tokens_entrada: tokensEntrada,
      tokens_saida: tokensSaida,
      custo_estimado_usd: null, // preço por modelo fica em configuracoes.precos_ia (ver DECISOES)
      duracao_ms: Date.now() - inicio,
      status: saida ? "concluida" : "erro",
      erro: saida ? null : ultimoErro,
      disparado_por: opcoes.registro.disparadoPor ?? null,
    });
  }
  if (!saida) throw new ErroIa(`IA não gerou uma resposta válida em 2 tentativas: ${ultimoErro}`);
  return saida;
}

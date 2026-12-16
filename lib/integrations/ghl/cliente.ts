import { z } from "zod";
import { redigirTexto } from "@/lib/segredos";

/**
 * Cliente da API v2 do GoHighLevel (services.leadconnectorhq.com), integração privada da subconta
 * Assessoria Royal. Confirmado no repositório oficial GoHighLevel/highlevel-api-docs (16/12/2026):
 * cabeçalho Version 2021-07-28; campos de texto longo como { id, field_value }.
 * O sistema NÃO cria nem altera workflows, bots ou automações (regra 0.2.6).
 */

export class ErroGhl extends Error {
  constructor(
    mensagem: string,
    public readonly status: number,
  ) {
    super(mensagem);
    this.name = "ErroGhl";
  }
  get limiteDeTaxa() {
    return this.status === 429;
  }
}

const CampoPersonalizado = z.object({
  id: z.string(),
  name: z.string(),
  fieldKey: z.string(), // ex.: "contact.resumo_diario"
  dataType: z.string().optional(),
});
export type CampoPersonalizado = z.infer<typeof CampoPersonalizado>;

const Contato = z.object({
  id: z.string(),
  firstName: z.string().nullish(),
  lastName: z.string().nullish(),
  name: z.string().nullish(),
  phone: z.string().nullish(),
});

export type OpcoesGhl = { token: string; versao?: string; base?: string; fetch?: typeof fetch };

export function criarClienteGhl(opcoes: OpcoesGhl) {
  const base = opcoes.base ?? "https://services.leadconnectorhq.com";
  const versao = opcoes.versao ?? "2021-07-28";
  const f: typeof fetch = (...args) => (opcoes.fetch ?? globalThis.fetch)(...args);

  async function chamar<T extends z.ZodType>(metodo: string, caminho: string, esquema: T, corpo?: unknown) {
    const resposta = await f(`${base}${caminho}`, {
      method: metodo,
      headers: {
        Authorization: `Bearer ${opcoes.token}`,
        Version: versao,
        Accept: "application/json",
        ...(corpo ? { "Content-Type": "application/json" } : {}),
      },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
    const json: unknown = await resposta.json().catch(() => ({}));
    if (!resposta.ok) {
      const msg = (json as { message?: string | string[] })?.message;
      const texto = Array.isArray(msg) ? msg.join("; ") : (msg ?? `HTTP ${resposta.status}`);
      throw new ErroGhl(redigirTexto(`GHL: ${texto}`.split(opcoes.token).join("[removido]")), resposta.status);
    }
    const ok = esquema.safeParse(json);
    if (!ok.success) throw new ErroGhl("GHL: resposta fora do formato esperado", resposta.status);
    return ok.data as z.infer<T>;
  }

  return {
    async listarCamposPersonalizados(locationId: string) {
      const r = await chamar(
        "GET",
        `/locations/${encodeURIComponent(locationId)}/customFields`,
        z.object({ customFields: z.array(CampoPersonalizado) }),
      );
      return r.customFields;
    },

    /** Procura o contato do cliente pelo telefone (sugestão de vínculo). */
    async buscarContatoPorTelefone(locationId: string, telefone: string) {
      const q = new URLSearchParams({ locationId, number: telefone });
      const r = await chamar("GET", `/contacts/search/duplicate?${q}`, z.object({ contact: Contato.nullish() }));
      return r.contact ?? null;
    },

    /** Grava texto em campos personalizados do contato (ids vindos de listarCamposPersonalizados). */
    async gravarCampos(contactId: string, campos: { id: string; field_value: string }[]) {
      await chamar("PUT", `/contacts/${encodeURIComponent(contactId)}`, z.object({}).passthrough(), {
        customFields: campos,
      });
    },

    /** Coloca o contato num workflow já existente (criado pelo Ed). */
    async adicionarAoWorkflow(contactId: string, workflowId: string) {
      const r = await chamar(
        "POST",
        `/contacts/${encodeURIComponent(contactId)}/workflow/${encodeURIComponent(workflowId)}`,
        z.object({ succeded: z.boolean().optional() }).passthrough(),
        {},
      );
      return r.succeded !== false;
    },
  };
}

export type ClienteGhl = ReturnType<typeof criarClienteGhl>;

/** Acha o id de um campo pela chave ("resumo_diario" casa com "contact.resumo_diario"). */
export function idDoCampo(campos: CampoPersonalizado[], chave: string): string {
  const achado = campos.find((c) => c.fieldKey === `contact.${chave}` || c.fieldKey === chave);
  if (!achado)
    throw new ErroGhl(`Campo personalizado "${chave}" não existe na subconta. Crie conforme o guia 17.3.`, 404);
  return achado.id;
}

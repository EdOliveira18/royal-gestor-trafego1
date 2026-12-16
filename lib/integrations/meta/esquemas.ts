import { z } from "zod";

/** Esquemas zod das respostas de leitura da Graph API v27.0 (seção 8.1.3). */

const numeroTexto = z.union([z.string(), z.number()]).transform((v) => Number(v));

export const Paginado = <T extends z.ZodType>(item: T) =>
  z.object({
    data: z.array(item),
    paging: z.object({ next: z.string().optional(), cursors: z.record(z.string(), z.string()).optional() }).optional(),
  });

export const ContaAnuncio = z.object({
  id: z.string(), // act_...
  account_id: z.string().optional(),
  name: z.string(),
  account_status: z.number(),
  disable_reason: z.number().nullish(),
  currency: z.string(),
  timezone_name: z.string(),
  amount_spent: numeroTexto.optional(),
  balance: numeroTexto.optional(),
  spend_cap: numeroTexto.optional(),
  is_prepay_account: z.boolean().optional(),
  funding_source_details: z.record(z.string(), z.unknown()).nullish(),
});
export type ContaAnuncio = z.infer<typeof ContaAnuncio>;

export const ContaResumo = z.object({ id: z.string(), name: z.string(), account_status: z.number().optional() });

export const Acao = z.object({ action_type: z.string(), value: z.union([z.string(), z.number()]) });

export const LinhaInsight = z.object({
  date_start: z.string(),
  date_stop: z.string(),
  account_id: z.string().optional(),
  campaign_id: z.string().optional(),
  campaign_name: z.string().optional(),
  adset_id: z.string().optional(),
  adset_name: z.string().optional(),
  ad_id: z.string().optional(),
  ad_name: z.string().optional(),
  spend: numeroTexto.default(0),
  impressions: numeroTexto.default(0),
  reach: numeroTexto.default(0),
  frequency: numeroTexto.optional(),
  clicks: numeroTexto.default(0),
  ctr: numeroTexto.optional(),
  cpc: numeroTexto.optional(),
  cpm: numeroTexto.optional(),
  actions: z.array(Acao).optional(),
  cost_per_action_type: z.array(Acao).optional(),
});
export type LinhaInsight = z.infer<typeof LinhaInsight>;

export const Anuncio = z.object({
  id: z.string(),
  name: z.string(),
  effective_status: z.string(),
  configured_status: z.string().optional(),
  adset_id: z.string().optional(),
  campaign_id: z.string().optional(),
  ad_review_feedback: z.record(z.string(), z.unknown()).nullish(),
  issues_info: z.array(z.record(z.string(), z.unknown())).nullish(),
});
export type Anuncio = z.infer<typeof Anuncio>;

export const Atividade = z.object({
  event_time: z.string(),
  event_type: z.string(),
  translated_event_type: z.string().optional(),
  actor_id: z.string().optional(),
  actor_name: z.string().optional(),
  object_id: z.string().optional(),
  object_name: z.string().optional(),
  object_type: z.string().optional(),
  extra_data: z.string().optional(), // JSON em texto
  date_time_in_timezone: z.string().optional(),
});
export type Atividade = z.infer<typeof Atividade>;

export const ErroGraph = z.object({
  error: z.object({
    message: z.string(),
    type: z.string().optional(),
    code: z.number(),
    error_subcode: z.number().optional(),
    fbtrace_id: z.string().optional(),
  }),
});

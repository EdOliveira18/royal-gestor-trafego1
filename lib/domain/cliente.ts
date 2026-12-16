import { z } from "zod";

/**
 * Cadastro do cliente (seção 9). Regra 0.2.5: nenhum campo de valor de contrato.
 * A verba diária de ANÚNCIOS pode (é dinheiro do cliente na Meta, não pagamento à Royal).
 */

const vazioParaNulo = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const textoOpcional = z.preprocess(vazioParaNulo, z.string().trim().max(500).nullable().optional());
const numeroOpcional = (min = 0) =>
  z.preprocess((v) => {
    const x = vazioParaNulo(v);
    return typeof x === "string" ? Number(x.replace(/\./g, "").replace(",", ".")) : x;
  }, z.number().min(min).nullable().optional());
const urlOpcional = z.preprocess(
  vazioParaNulo,
  z.string().trim().url("Link inválido (use https://…)").nullable().optional(),
);

export const STATUS_CLIENTE = ["onboarding", "ativo", "pausado", "encerrado"] as const;

export const CadastroCliente = z.object({
  nome_fantasia: z.string().trim().min(2, "Informe o nome da loja."),
  codigo: z
    .string()
    .trim()
    .transform((s) => s.toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, ""))
    .pipe(z.string().regex(/^[A-Z0-9_-]{2,20}$/, "Código: 2 a 20 letras ou números, sem espaço (ex.: PORTES).")),
  cidade: textoOpcional,
  uf: z.preprocess(vazioParaNulo, z.string().trim().toUpperCase().length(2, "UF com 2 letras.").nullable().optional()),
  endereco_loja: textoOpcional,
  latitude: numeroOpcional(-90),
  longitude: numeroOpcional(-180),
  raio_padrao_km: numeroOpcional(1),
  instagram: textoOpcional,
  site: urlOpcional,
  politica_privacidade_url: urlOpcional,
  gestor_trafego_id: z.preprocess(vazioParaNulo, z.string().uuid().nullable().optional()),
  cs_id: z.preprocess(vazioParaNulo, z.string().uuid().nullable().optional()),
  programa: textoOpcional,
  status: z.enum(STATUS_CLIENTE).default("onboarding"),
  data_inicio: z.preprocess(vazioParaNulo, z.string().date().nullable().optional()),
  data_proxima_reuniao_mensal: z.preprocess(vazioParaNulo, z.string().date().nullable().optional()),
  criativos_mes_contratados: numeroOpcional(0),
  verba_diaria_brl: numeroOpcional(0),
  cpl_alvo_brl: numeroOpcional(0),
  leads_mes_meta: numeroOpcional(0),
  contato_nome: textoOpcional,
  contato_whatsapp: textoOpcional,
  ghl_contact_id: textoOpcional,
  envio_resumo_automatico: z.preprocess((v) => v === "on" || v === true || v === "true", z.boolean()).default(false),
  cliente_aprova_criativo: z.preprocess((v) => v === "on" || v === true || v === "true", z.boolean()).default(false),
  observacoes: z.preprocess(vazioParaNulo, z.string().trim().max(4000).nullable().optional()),
});
export type CadastroCliente = z.infer<typeof CadastroCliente>;

/** Palavras que indicam valor de contrato: bloqueadas em campos de texto livre (regra 0.2.5). */
const VALOR_CONTRATO = /\b(mensalidade|parcela|sinal|valor do contrato|fee|honor[aá]rios?)\b[^.\n]{0,40}(r\$|\d)/i;

export function mencionaValorDeContrato(texto: string | null | undefined): boolean {
  return !!texto && VALOR_CONTRATO.test(texto);
}

/** Semáforo da lista de clientes: compara o CPL de 7 dias com o alvo. */
export function semaforo(
  cpl7d: number | null,
  alvo: number | null,
  leads7d: number,
  gasto7d: number,
): "verde" | "amarelo" | "vermelho" | "cinza" {
  if (gasto7d <= 0) return "cinza";
  if (leads7d === 0) return "vermelho";
  if (!alvo || cpl7d === null) return "verde";
  if (cpl7d <= alvo) return "verde";
  if (cpl7d <= alvo * 1.5) return "amarelo";
  return "vermelho";
}

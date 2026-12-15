import "server-only";
import { z } from "zod";

/**
 * Variáveis do servidor. Lidas sob demanda para o build não exigir segredos.
 * Nunca exponha este objeto ao navegador.
 */
const esquema = z.object({
  APP_URL: z.string().url().default("http://localhost:3000"),
  MODO_ENVIO: z.enum(["teste", "producao"]).default("teste"),
  CONTATO_TESTE_GHL_ID: z.string().optional(),
  CHAVE_CRIPTOGRAFIA: z.string().optional(),
  CRON_SECRET: z.string().optional(),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  ANTHROPIC_MODELO_PADRAO: z.string().default("claude-sonnet-5-5"),
  ANTHROPIC_MODELO_AVANCADO: z.string().default("claude-opus-5-5"),
  META_APP_ID: z.string().optional(),
  META_APP_SECRET: z.string().optional(),
  META_BUSINESS_ID: z.string().optional(),
  META_SYSTEM_USER_TOKEN: z.string().optional(),
  META_GRAPH_VERSION: z.string().optional(),
  META_MODO: z.enum(["dry_run", "validate_only", "real"]).default("validate_only"),
  TACTIQ_MCP_URL: z.string().url().default("https://mcp.tactiq.io"),
  TACTIQ_OAUTH_REDIRECT_URL: z.string().optional(),
  GHL_TOKEN: z.string().optional(),
  GHL_LOCATION_ID: z.string().optional(),
  GHL_API_VERSION: z.string().optional(),
  GHL_WORKFLOW_RESUMO_ID: z.string().optional(),
  GHL_WORKFLOW_AVISO_ID: z.string().optional(),
  GHL_WORKFLOW_RELATORIO_ID: z.string().optional(),
  GHL_WORKFLOW_EQUIPE_ID: z.string().optional(),
  CLICKUP_SYNC: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  CLICKUP_TOKEN: z.string().optional(),
  CLICKUP_TEAM_ID: z.string().optional(),
  CLICKUP_LIST_CRIATIVOS_ID: z.string().optional(),
  CLICKUP_WEBHOOK_SECRET: z.string().optional(),
});

export type Env = z.infer<typeof esquema>;

let cache: Env | undefined;

export function env(): Env {
  if (!cache) {
    // Strings vazias contam como "não configurado"
    const bruto = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== undefined && v !== ""));
    cache = esquema.parse(bruto);
  }
  return cache;
}

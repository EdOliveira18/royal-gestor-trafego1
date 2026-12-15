import "server-only";

export type EstadoIntegracao = "configurada" | "incompleta" | "desligada" | "por_usuario";

export type StatusIntegracao = {
  chave: "meta" | "anthropic" | "ghl" | "clickup" | "tactiq" | "supabase";
  nome: string;
  estado: EstadoIntegracao;
  detalhe: string;
  faltando: string[];
};

const tem = (nome: string) => Boolean(process.env[nome]?.trim());

function avaliar(
  chave: StatusIntegracao["chave"],
  nome: string,
  obrigatorias: string[],
  detalheOk: string,
): StatusIntegracao {
  const faltando = obrigatorias.filter((v) => !tem(v));
  return {
    chave,
    nome,
    estado: faltando.length === 0 ? "configurada" : "incompleta",
    detalhe: faltando.length === 0 ? detalheOk : "Faltam variáveis de ambiente.",
    faltando,
  };
}

/**
 * Status de configuração (presença das variáveis, nunca o valor).
 * A verificação de acesso real de cada API entra no relatório de verificação e na tela de saúde (Fase 3).
 */
export function statusIntegracoes(): StatusIntegracao[] {
  const clickupLigado = process.env.CLICKUP_SYNC === "true";
  return [
    avaliar(
      "supabase",
      "Supabase",
      ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"],
      "Banco, login e arquivos.",
    ),
    avaliar(
      "meta",
      "Meta (Marketing API)",
      ["META_SYSTEM_USER_TOKEN", "META_BUSINESS_ID", "META_APP_ID", "META_APP_SECRET", "META_GRAPH_VERSION"],
      `Modo de escrita: ${process.env.META_MODO ?? "validate_only"}.`,
    ),
    avaliar("anthropic", "Anthropic (IA)", ["ANTHROPIC_API_KEY"], "Modelos definidos nas variáveis de ambiente."),
    avaliar(
      "ghl",
      "GoHighLevel (WhatsApp)",
      ["GHL_TOKEN", "GHL_LOCATION_ID", "GHL_API_VERSION", "GHL_WORKFLOW_RESUMO_ID", "CONTATO_TESTE_GHL_ID"],
      `Modo de envio: ${process.env.MODO_ENVIO === "producao" ? "produção" : "teste (tudo vai para o contato de teste)"}.`,
    ),
    clickupLigado
      ? avaliar(
          "clickup",
          "ClickUp",
          ["CLICKUP_TOKEN", "CLICKUP_TEAM_ID", "CLICKUP_LIST_CRIATIVOS_ID"],
          "Espelho dos pedidos de criativo ligado.",
        )
      : {
          chave: "clickup",
          nome: "ClickUp",
          estado: "desligada",
          detalhe: "Desligado até o Ed indicar a lista (CLICKUP_SYNC=false).",
          faltando: [],
        },
    {
      chave: "tactiq",
      nome: "Tactiq",
      estado: "por_usuario",
      detalhe: "Cada usuário conecta o próprio Tactiq (Fase 2).",
      faltando: [],
    },
  ];
}

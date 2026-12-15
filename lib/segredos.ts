const CHAVES_SENSIVEIS = /token|secret|senha|password|authorization|api[_-]?key|chave|cookie/i;

/** Remove segredos de qualquer payload antes de gravar em log ou auditoria (regra 0.2.7 e 0.2.8). */
export function semSegredos<T>(valor: T): T {
  if (Array.isArray(valor)) return valor.map(semSegredos) as T;
  if (valor && typeof valor === "object") {
    return Object.fromEntries(
      Object.entries(valor as Record<string, unknown>).map(([k, v]) => [
        k,
        CHAVES_SENSIVEIS.test(k) ? "[removido]" : semSegredos(v),
      ]),
    ) as T;
  }
  return valor;
}

const PADROES_TEXTO: RegExp[] = [
  /(access_token|token|secret|api_key|apikey|password|senha)=([^&\s"']+)/gi, // em URLs e querystrings
  /Bearer\s+[A-Za-z0-9._~+/=-]+/g,
  /sk-ant-[A-Za-z0-9_-]+/g, // Anthropic
  /\bEAA[A-Za-z0-9]{20,}/g, // tokens da Meta
  /pit-[A-Za-z0-9-]{20,}/g, // integração privada do GHL
  /\bpk_[A-Za-z0-9_]{20,}/g, // ClickUp
];

/** Apaga tokens que aparecem dentro de textos livres (mensagens de erro, URLs). */
export function redigirTexto(texto: string): string {
  return PADROES_TEXTO.reduce(
    (t, re) => t.replace(re, (m, chave?: string) => (chave && m.includes("=") ? `${chave}=[removido]` : "[removido]")),
    texto,
  );
}

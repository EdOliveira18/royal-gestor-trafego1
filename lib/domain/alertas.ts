/**
 * Motor de alertas (seção 14). Recebe o retrato do cliente e devolve os alertas que valem AGORA.
 * Quem chama compara com os alertas abertos: o que não voltar mais aqui é resolvido sozinho.
 */

export type Severidade = "critica" | "alta" | "media" | "info";
export type Destinatario = "gestor" | "admin" | "cs" | "editor";

export type Alerta = {
  tipo: string;
  severidade: Severidade;
  destinatarios: Destinatario[];
  titulo: string;
  mensagem: string;
  /** Um por tipo, objeto e dia. */
  chave: string;
  objetoId?: string;
};

export type LimitesAlertas = {
  sem_gasto_ate_hora: number;
  sem_leads_horas: number;
  cpl_alto_multiplicador: number;
  frequencia_7d_max: number;
  saldo_minimo_dias_verba: number;
  alerta_saldo_ativo: boolean;
  onboarding_max_dias: number;
  reuniao_mensal_dias: number;
};

export const LIMITES_PADRAO: LimitesAlertas = {
  sem_gasto_ate_hora: 14,
  sem_leads_horas: 48,
  cpl_alto_multiplicador: 1.5,
  frequencia_7d_max: 3,
  saldo_minimo_dias_verba: 3,
  alerta_saldo_ativo: false,
  onboarding_max_dias: 10,
  reuniao_mensal_dias: 30,
};

export type RetratoCliente = {
  clienteId: string;
  nome: string;
  status: "onboarding" | "ativo" | "pausado" | "encerrado";
  dataRef: string; // aaaa-mm-dd (dia no fuso da conta)
  horaAtual: number; // 0-23 no fuso da conta
  conta?: { id: string; account_status: number; disable_reason?: number | null } | null;
  anuncios?: { id: string; nome: string; effective_status: string; temProblema?: boolean }[];
  /** A conta tem campanha ativa e verba: deveria estar gastando. */
  deveriaRodar: boolean;
  gastoHoje: number;
  leads48h: number;
  gasto48h: number;
  cplOntem: number | null;
  cplAlvo: number | null;
  cplMedia7d: number | null;
  frequencia7d: number | null;
  saldoDisponivel?: number | null;
  verbaDiaria?: number | null;
  diasEmOnboarding?: number | null;
  diasDesdeReuniaoMensal?: number | null;
};

/** Códigos de account_status da Meta (Marketing API). 1 = ativa. */
const STATUS_CONTA: Record<number, string> = {
  1: "ativa",
  2: "desativada",
  3: "com pagamento pendente",
  7: "em análise de risco",
  8: "aguardando acerto de pagamento",
  9: "em período de carência",
  100: "em processo de encerramento",
  101: "encerrada",
};

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function avaliarAlertas(r: RetratoCliente, limites: LimitesAlertas = LIMITES_PADRAO): Alerta[] {
  const alertas: Alerta[] = [];
  const add = (a: Omit<Alerta, "chave"> & { objeto?: string }) => {
    const { objeto, ...resto } = a;
    alertas.push({ ...resto, objetoId: objeto, chave: `${a.tipo}:${objeto ?? r.clienteId}:${r.dataRef}` });
  };
  const rodando = r.status === "ativo";

  // Conta com problema — crítica
  if (r.conta && r.conta.account_status !== 1) {
    const descricao = STATUS_CONTA[r.conta.account_status] ?? `com status ${r.conta.account_status}`;
    add({
      tipo: "conta_problema",
      severidade: "critica",
      destinatarios: ["gestor", "admin"],
      titulo: `${r.nome}: conta de anúncio ${descricao}`,
      mensagem: "A conta de anúncio não está ativa. Os anúncios podem estar parados.",
      objeto: r.conta.id,
    });
  }

  // Anúncio reprovado ou com problema — um alerta por anúncio
  for (const ad of r.anuncios ?? []) {
    if (ad.effective_status === "DISAPPROVED" || ad.effective_status === "WITH_ISSUES" || ad.temProblema) {
      add({
        tipo: "anuncio_problema",
        severidade: "alta",
        destinatarios: ["gestor"],
        titulo: `${r.nome}: anúncio ${ad.effective_status === "DISAPPROVED" ? "reprovado" : "com problema"}`,
        mensagem: `O anúncio "${ad.nome}" precisa de atenção.`,
        objeto: ad.id,
      });
    }
  }

  if (rodando && r.deveriaRodar) {
    // Sem gasto até as 14h
    if (r.horaAtual >= limites.sem_gasto_ate_hora && r.gastoHoje <= 0) {
      add({
        tipo: "sem_gasto",
        severidade: "alta",
        destinatarios: ["gestor"],
        titulo: `${r.nome}: sem gasto hoje`,
        mensagem: `Até as ${limites.sem_gasto_ate_hora}h a conta não gastou nada, mas deveria estar rodando.`,
      });
    }
    // Sem leads em 48h com gasto
    if (r.leads48h === 0 && r.gasto48h > 0) {
      add({
        tipo: "sem_leads",
        severidade: "alta",
        destinatarios: ["gestor"],
        titulo: `${r.nome}: nenhum lead em ${limites.sem_leads_horas}h`,
        mensagem: `Foram investidos ${brl(r.gasto48h)} nas últimas ${limites.sem_leads_horas}h sem nenhum lead.`,
      });
    }
  }

  // CPL alto (ontem acima de 1,5× o alvo; sem alvo, a média de 7 dias)
  const referencia = r.cplAlvo ?? r.cplMedia7d;
  if (rodando && r.cplOntem !== null && referencia && r.cplOntem > referencia * limites.cpl_alto_multiplicador) {
    add({
      tipo: "cpl_alto",
      severidade: "media",
      destinatarios: ["gestor"],
      titulo: `${r.nome}: custo por lead alto`,
      mensagem: `Ontem o custo por lead foi ${brl(r.cplOntem)}, acima de ${limites.cpl_alto_multiplicador}× ${r.cplAlvo ? "o alvo" : "a média de 7 dias"} (${brl(referencia)}).`,
    });
  }

  // Frequência alta
  if (rodando && r.frequencia7d !== null && r.frequencia7d > limites.frequencia_7d_max) {
    add({
      tipo: "frequencia_alta",
      severidade: "media",
      destinatarios: ["gestor"],
      titulo: `${r.nome}: frequência alta`,
      mensagem: `A mesma pessoa está vendo os anúncios ${r.frequencia7d.toFixed(1).replace(".", ",")} vezes em 7 dias. Pode ser hora de criativo novo.`,
    });
  }

  // Saldo baixo — só com campo confiável e alerta ligado
  if (
    limites.alerta_saldo_ativo &&
    r.saldoDisponivel != null &&
    r.verbaDiaria &&
    r.saldoDisponivel < r.verbaDiaria * limites.saldo_minimo_dias_verba
  ) {
    add({
      tipo: "saldo_baixo",
      severidade: "alta",
      destinatarios: ["gestor"],
      titulo: `${r.nome}: saldo acabando`,
      mensagem: `O saldo (${brl(r.saldoDisponivel)}) cobre menos de ${limites.saldo_minimo_dias_verba} dias de verba.`,
    });
  }

  // Onboarding atrasado
  if (r.status === "onboarding" && (r.diasEmOnboarding ?? 0) > limites.onboarding_max_dias) {
    add({
      tipo: "onboarding_atrasado",
      severidade: "alta",
      destinatarios: ["admin"],
      titulo: `${r.nome}: onboarding há ${r.diasEmOnboarding} dias`,
      mensagem: `O onboarding passou de ${limites.onboarding_max_dias} dias.`,
    });
  }

  // Reunião mensal
  if (rodando && r.diasDesdeReuniaoMensal != null && r.diasDesdeReuniaoMensal > limites.reuniao_mensal_dias) {
    add({
      tipo: "reuniao_mensal",
      severidade: "media",
      destinatarios: ["gestor", "cs"],
      titulo: `${r.nome}: reunião mensal atrasada`,
      mensagem: `A última reunião mensal foi há ${r.diasDesdeReuniaoMensal} dias.`,
    });
  }

  return alertas;
}

/** Compara com os abertos: o que abrir, o que resolver sozinho (a condição sumiu). */
export function reconciliar(atuais: Alerta[], abertos: { chave: string }[]) {
  const chavesAtuais = new Set(atuais.map((a) => a.chave));
  const chavesAbertas = new Set(abertos.map((a) => a.chave));
  return {
    abrir: atuais.filter((a) => !chavesAbertas.has(a.chave)),
    resolver: abertos.filter((a) => !chavesAtuais.has(a.chave)).map((a) => a.chave),
  };
}

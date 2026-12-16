import { addDays, endOfMonth, endOfWeek, format, startOfMonth, startOfWeek } from "date-fns";

/**
 * Visão de calendário dos clientes. Funções puras: recebem os dados e devolvem
 * a grade do mês e os eventos por dia (chave aaaa-mm-dd).
 */

export type TipoEvento = "reuniao_mensal" | "reuniao" | "inicio" | "fim_onboarding" | "prazo_criativo";

export type EventoCalendario = {
  data: string; // aaaa-mm-dd
  tipo: TipoEvento;
  clienteId: string;
  cliente: string;
  titulo: string;
  atrasado?: boolean;
};

export const ROTULO_EVENTO: Record<TipoEvento, string> = {
  reuniao_mensal: "Reunião mensal",
  reuniao: "Reunião",
  inicio: "Início do cliente",
  fim_onboarding: "Fim do onboarding",
  prazo_criativo: "Prazo de criativo",
};

/** Mês no formato "aaaa-mm"; inválido cai no mês de referência. */
export function lerMes(valor: string | undefined, referencia: string): { ano: number; mes: number } {
  const m = /^(\d{4})-(\d{2})$/.exec(valor ?? "") ?? /^(\d{4})-(\d{2})/.exec(referencia)!;
  const ano = Number(m[1]);
  const mes = Math.min(12, Math.max(1, Number(m[2])));
  return { ano, mes };
}

export function mesVizinho(ano: number, mes: number, delta: number): string {
  const d = new Date(ano, mes - 1 + delta, 1);
  return format(d, "yyyy-MM");
}

/** Semanas completas (domingo a sábado) que cobrem o mês. */
export function gradeDoMes(ano: number, mes: number): { data: string; doMes: boolean }[][] {
  const primeiro = startOfMonth(new Date(ano, mes - 1, 1));
  const inicio = startOfWeek(primeiro, { weekStartsOn: 0 });
  const fim = endOfWeek(endOfMonth(primeiro), { weekStartsOn: 0 });
  const semanas: { data: string; doMes: boolean }[][] = [];
  for (let d = inicio; d <= fim; d = addDays(d, 7)) {
    semanas.push(
      Array.from({ length: 7 }, (_, i) => {
        const dia = addDays(d, i);
        return { data: format(dia, "yyyy-MM-dd"), doMes: dia.getMonth() === mes - 1 };
      }),
    );
  }
  return semanas;
}

function somarDias(data: string, dias: number): string {
  const [a, m, d] = data.split("-").map(Number);
  return format(addDays(new Date(a!, m! - 1, d!), dias), "yyyy-MM-dd");
}

export type DadosCalendario = {
  hoje: string;
  onboardingMaxDias: number;
  clientes: {
    id: string;
    nome: string;
    status: string;
    data_inicio: string | null;
    data_proxima_reuniao_mensal: string | null;
  }[];
  reunioes: { cliente_id: string; data: string; tipo: string }[];
  pedidos: { cliente_id: string; prazo: string | null; status: string; formato: string; quantidade: number }[];
};

/** Monta os eventos de todos os clientes, indexados por dia. */
export function eventosPorDia(d: DadosCalendario): Map<string, EventoCalendario[]> {
  const nomes = new Map(d.clientes.map((c) => [c.id, c.nome]));
  const eventos: EventoCalendario[] = [];
  const add = (e: EventoCalendario) => eventos.push(e);

  for (const c of d.clientes) {
    if (c.status === "encerrado") continue;
    if (c.data_proxima_reuniao_mensal) {
      add({
        data: c.data_proxima_reuniao_mensal,
        tipo: "reuniao_mensal",
        clienteId: c.id,
        cliente: c.nome,
        titulo: "Reunião mensal",
        atrasado: c.data_proxima_reuniao_mensal < d.hoje,
      });
    }
    if (c.data_inicio) {
      add({ data: c.data_inicio, tipo: "inicio", clienteId: c.id, cliente: c.nome, titulo: "Início do cliente" });
      if (c.status === "onboarding") {
        const limite = somarDias(c.data_inicio, d.onboardingMaxDias);
        add({
          data: limite,
          tipo: "fim_onboarding",
          clienteId: c.id,
          cliente: c.nome,
          titulo: "Prazo do onboarding",
          atrasado: limite < d.hoje,
        });
      }
    }
  }
  for (const r of d.reunioes) {
    add({
      data: r.data.slice(0, 10),
      tipo: "reuniao",
      clienteId: r.cliente_id,
      cliente: nomes.get(r.cliente_id) ?? "",
      titulo:
        r.tipo === "onboarding" ? "Reunião de onboarding" : r.tipo === "mensal" ? "Reunião mensal (feita)" : "Reunião",
    });
  }
  for (const p of d.pedidos) {
    if (!p.prazo || ["aprovado", "no_ar", "rascunho"].includes(p.status)) continue;
    add({
      data: p.prazo,
      tipo: "prazo_criativo",
      clienteId: p.cliente_id,
      cliente: nomes.get(p.cliente_id) ?? "",
      titulo: `${p.quantidade} ${p.formato === "video" ? "vídeo(s)" : "imagem(ns)"}`,
      atrasado: p.prazo < d.hoje,
    });
  }

  const mapa = new Map<string, EventoCalendario[]>();
  for (const e of eventos.sort((a, b) => a.cliente.localeCompare(b.cliente, "pt-BR"))) {
    mapa.set(e.data, [...(mapa.get(e.data) ?? []), e]);
  }
  return mapa;
}

import Link from "next/link";
import { AbasClientes } from "@/components/app/abas-clientes";
import { CabecalhoPagina } from "@/components/app/cabecalho";
import { variantesBotao } from "@/components/ui/button";
import { Cartao, DescricaoCartao, TituloCartao } from "@/components/ui/card";
import { Selecao } from "@/components/ui/input";
import { exigirPerfil } from "@/lib/auth";
import { calendarioDoMes } from "@/lib/dados/calendario";
import { listarEquipe } from "@/lib/dados/clientes";
import { dataNoFuso } from "@/lib/domain/agenda";
import { lerMes, mesVizinho, ROTULO_EVENTO, type EventoCalendario, type TipoEvento } from "@/lib/domain/calendario";
import { cn } from "@/lib/utils";

const COR: Record<TipoEvento, string> = {
  reuniao_mensal: "bg-ouro-500/20 text-ouro-100 ring-ouro-500/40",
  reuniao: "bg-sky-500/15 text-sky-200 ring-sky-500/30",
  inicio: "bg-emerald-500/15 text-emerald-200 ring-emerald-500/30",
  fim_onboarding: "bg-violet-500/15 text-violet-200 ring-violet-500/30",
  prazo_criativo: "bg-zinc-500/15 text-zinc-200 ring-zinc-500/30",
};
const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

function Evento({ e, compacto }: { e: EventoCalendario; compacto?: boolean }) {
  return (
    <Link
      href={`/clientes/${e.clienteId}`}
      title={`${ROTULO_EVENTO[e.tipo]} · ${e.cliente}${e.atrasado ? " · atrasado" : ""}`}
      className={cn(
        "block truncate rounded px-1.5 py-0.5 text-[11px] ring-1 hover:brightness-125",
        COR[e.tipo],
        e.atrasado && "ring-red-500/70",
      )}
    >
      {e.atrasado && "⚠ "}
      {compacto ? e.cliente : `${e.cliente} · ${e.titulo}`}
    </Link>
  );
}

export default async function CalendarioClientes({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; gestor?: string }>;
}) {
  const perfil = await exigirPerfil(["admin", "gestor_trafego", "cs"]);
  const filtros = await searchParams;
  const hoje = dataNoFuso(new Date());
  const { ano, mes } = lerMes(filtros.mes, hoje);
  const [cal, equipe] = await Promise.all([calendarioDoMes(ano, mes, filtros.gestor), listarEquipe()]);
  const gestores = equipe.filter((e) => e.papel === "gestor_trafego" || e.papel === "admin");
  const link = (m: string) =>
    `?${new URLSearchParams({ mes: m, ...(filtros.gestor ? { gestor: filtros.gestor } : {}) })}`;
  const diasComEvento = cal.grade.flat().filter((d) => d.doMes && cal.eventos.get(d.data)?.length);

  return (
    <>
      <CabecalhoPagina
        titulo="Clientes"
        descricao="Reuniões mensais, reuniões feitas, início dos clientes, prazo do onboarding e prazos de criativo."
      />
      <AbasClientes atual="calendario" />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Link
          href={link(mesVizinho(ano, mes, -1))}
          className={variantesBotao({ variante: "contorno", tamanho: "peq" })}
          aria-label="Mês anterior"
        >
          ←
        </Link>
        <h2 className="font-titulo text-ouro-100 min-w-40 text-center text-xl">
          {MESES[mes - 1]} de {ano}
        </h2>
        <Link
          href={link(mesVizinho(ano, mes, 1))}
          className={variantesBotao({ variante: "contorno", tamanho: "peq" })}
          aria-label="Próximo mês"
        >
          →
        </Link>
        <Link href={link(hoje.slice(0, 7))} className={variantesBotao({ variante: "fantasma", tamanho: "peq" })}>
          Hoje
        </Link>
        {perfil.papel !== "gestor_trafego" && (
          <form className="ml-auto flex gap-2">
            <input type="hidden" name="mes" value={`${ano}-${String(mes).padStart(2, "0")}`} />
            <Selecao name="gestor" defaultValue={filtros.gestor ?? ""} className="w-auto">
              <option value="">Todos os gestores</option>
              {gestores.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nome}
                </option>
              ))}
            </Selecao>
            <button className={variantesBotao({ variante: "contorno", tamanho: "peq" })}>Filtrar</button>
          </form>
        )}
      </div>

      <div className="mb-4 flex flex-wrap gap-2 text-xs">
        {(Object.keys(ROTULO_EVENTO) as TipoEvento[]).map((t) => (
          <span key={t} className={cn("rounded px-2 py-0.5 ring-1", COR[t])}>
            {ROTULO_EVENTO[t]}
          </span>
        ))}
        <span className="rounded px-2 py-0.5 text-red-300 ring-1 ring-red-500/70">⚠ atrasado</span>
      </div>

      {/* Computador: grade do mês */}
      <Cartao className="hidden overflow-hidden p-0 md:block">
        <div className="grid grid-cols-7 border-b border-white/5 text-center text-xs tracking-wide text-zinc-500 uppercase">
          {DIAS.map((d) => (
            <div key={d} className="py-2">
              {d}
            </div>
          ))}
        </div>
        {cal.grade.map((semana) => (
          <div key={semana[0]!.data} className="grid grid-cols-7 border-b border-white/5 last:border-0">
            {semana.map((dia) => {
              const evs = cal.eventos.get(dia.data) ?? [];
              return (
                <div
                  key={dia.data}
                  className={cn(
                    "min-h-28 space-y-1 border-r border-white/5 p-1.5 last:border-0",
                    !dia.doMes && "bg-black/30 opacity-50",
                    dia.data === hoje && "bg-ouro-500/[0.06]",
                  )}
                >
                  <div
                    className={cn(
                      "text-right text-xs",
                      dia.data === hoje ? "text-ouro-200 font-semibold" : "text-zinc-500",
                    )}
                  >
                    {Number(dia.data.slice(8))}
                  </div>
                  {evs.slice(0, 4).map((e, i) => (
                    <Evento key={i} e={e} compacto />
                  ))}
                  {evs.length > 4 && <div className="text-[11px] text-zinc-500">+{evs.length - 4} mais</div>}
                </div>
              );
            })}
          </div>
        ))}
      </Cartao>

      {/* Celular: agenda por dia */}
      <div className="space-y-3 md:hidden">
        {diasComEvento.length === 0 && (
          <Cartao>
            <DescricaoCartao>Nada marcado neste mês.</DescricaoCartao>
          </Cartao>
        )}
        {diasComEvento.map((d) => (
          <Cartao key={d.data} className="p-4">
            <div className={cn("mb-2 text-sm", d.data === hoje ? "text-ouro-200" : "text-zinc-400")}>
              {DIAS[new Date(`${d.data}T12:00:00`).getDay()]}, {d.data.slice(8)}/{d.data.slice(5, 7)}
              {d.data === hoje && " · hoje"}
            </div>
            <div className="space-y-1">
              {cal.eventos.get(d.data)!.map((e, i) => (
                <Evento key={i} e={e} />
              ))}
            </div>
          </Cartao>
        ))}
      </div>

      {cal.semData.length > 0 && (
        <Cartao className="mt-6">
          <TituloCartao>Clientes ativos sem reunião mensal marcada ({cal.semData.length})</TituloCartao>
          <DescricaoCartao className="mt-1 mb-3">
            Defina a data em Cadastro e briefing → Próxima reunião mensal.
          </DescricaoCartao>
          <div className="flex flex-wrap gap-2">
            {cal.semData.map((c) => (
              <Link
                key={c.id}
                href={`/clientes/${c.id}?aba=cadastro`}
                className={variantesBotao({ variante: "fantasma", tamanho: "peq" })}
              >
                {c.nome}
              </Link>
            ))}
          </div>
        </Cartao>
      )}
    </>
  );
}

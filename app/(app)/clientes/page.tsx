import Link from "next/link";
import { AbasClientes } from "@/components/app/abas-clientes";
import { CabecalhoPagina } from "@/components/app/cabecalho";
import { Selo } from "@/components/ui/badge";
import { variantesBotao } from "@/components/ui/button";
import { Cartao, DescricaoCartao } from "@/components/ui/card";
import { Selecao } from "@/components/ui/input";
import { exigirPerfil } from "@/lib/auth";
import { listarClientes, listarEquipe } from "@/lib/dados/clientes";
import { formatarBRL, formatarData } from "@/lib/formato";

const COR = { verde: "bg-emerald-400", amarelo: "bg-amber-400", vermelho: "bg-red-500", cinza: "bg-zinc-600" } as const;
const STATUS: Record<string, string> = {
  onboarding: "Onboarding",
  ativo: "Ativo",
  pausado: "Pausado",
  encerrado: "Encerrado",
};

export default async function PaginaClientes({
  searchParams,
}: {
  searchParams: Promise<{ gestor?: string; status?: string }>;
}) {
  const perfil = await exigirPerfil(["admin", "gestor_trafego", "cs"]);
  const filtros = await searchParams;
  const [clientes, equipe] = await Promise.all([listarClientes(filtros), listarEquipe()]);
  const gestores = equipe.filter((e) => e.papel === "gestor_trafego" || e.papel === "admin");

  return (
    <>
      <CabecalhoPagina
        titulo="Clientes"
        descricao={`${clientes.length} cliente(s). Semáforo: custo por lead de 7 dias contra o alvo.`}
        acoes={
          perfil.papel !== "cs" ? (
            <Link href="/clientes/novo" className={variantesBotao({})}>
              Novo cliente
            </Link>
          ) : undefined
        }
      />
      <AbasClientes atual="lista" />
      <form className="mb-4 flex flex-wrap gap-3">
        {perfil.papel !== "gestor_trafego" && (
          <Selecao name="gestor" defaultValue={filtros.gestor ?? ""} className="w-auto">
            <option value="">Todos os gestores</option>
            {gestores.map((g) => (
              <option key={g.id} value={g.id}>
                {g.nome}
              </option>
            ))}
          </Selecao>
        )}
        <Selecao name="status" defaultValue={filtros.status ?? ""} className="w-auto">
          <option value="">Todas as situações</option>
          {Object.entries(STATUS).map(([v, r]) => (
            <option key={v} value={v}>
              {r}
            </option>
          ))}
        </Selecao>
        <button className={variantesBotao({ variante: "contorno" })}>Filtrar</button>
      </form>

      {clientes.length === 0 ? (
        <Cartao>
          <DescricaoCartao>Nenhum cliente encontrado.</DescricaoCartao>
        </Cartao>
      ) : (
        <Cartao className="overflow-x-auto p-0">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="text-left text-xs tracking-wide text-zinc-500 uppercase">
              <tr className="border-b border-white/5">
                <th className="p-3" />
                <th className="p-3">Cliente</th>
                <th className="p-3">Situação</th>
                <th className="p-3 text-right">Gasto hoje</th>
                <th className="p-3 text-right">Leads hoje</th>
                <th className="p-3 text-right">CPL 7 dias / alvo</th>
                <th className="p-3">Último resumo</th>
                <th className="p-3">Gestor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {clientes.map((c) => (
                <tr key={c.id} className="hover:bg-white/[0.02]">
                  <td className="p-3">
                    <span className={`inline-block size-2.5 rounded-full ${COR[c.cor]}`} title={c.cor} />
                  </td>
                  <td className="p-3">
                    <Link href={`/clientes/${c.id}`} className="hover:text-ouro-200 text-zinc-100">
                      {c.nome_fantasia}
                    </Link>
                    <div className="text-xs text-zinc-500">
                      {c.codigo}
                      {c.cidade ? ` · ${c.cidade}/${c.uf ?? ""}` : ""}
                    </div>
                  </td>
                  <td className="p-3">
                    <Selo cor={c.status === "ativo" ? "verde" : c.status === "onboarding" ? "ouro" : "cinza"}>
                      {STATUS[c.status]}
                    </Selo>
                  </td>
                  <td className="p-3 text-right tabular-nums">{formatarBRL(c.hoje.investimento)}</td>
                  <td className="p-3 text-right tabular-nums">{c.hoje.leads}</td>
                  <td className="p-3 text-right tabular-nums">
                    {c.seteDias.cpl === null ? "—" : formatarBRL(c.seteDias.cpl)}
                    <span className="text-zinc-500"> / {c.cpl_alvo_brl ? formatarBRL(c.cpl_alvo_brl) : "—"}</span>
                  </td>
                  <td className="p-3 text-zinc-400">{c.ultimoResumo ? formatarData(c.ultimoResumo) : "—"}</td>
                  <td className="p-3 text-zinc-400">{c.gestorNome ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Cartao>
      )}
    </>
  );
}

import Link from "next/link";
import { CabecalhoPagina } from "@/components/app/cabecalho";
import { Selo } from "@/components/ui/badge";
import { Botao, variantesBotao } from "@/components/ui/button";
import { Cartao, DescricaoCartao } from "@/components/ui/card";
import { exigirPerfil } from "@/lib/auth";
import { formatarDataHora } from "@/lib/formato";
import { criarClienteServidor } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { atualizarNotificacao, marcarTodasLidas } from "./acoes";

const SEV = {
  critica: { cor: "vermelho", rotulo: "Crítica" },
  alta: { cor: "amarelo", rotulo: "Alta" },
  media: { cor: "cinza", rotulo: "Média" },
  info: { cor: "ouro", rotulo: "Info" },
} as const;

export default async function PaginaNotificacoes({
  searchParams,
}: {
  searchParams: Promise<{ ver?: string; sev?: string }>;
}) {
  await exigirPerfil();
  const { ver = "abertas", sev } = await searchParams;
  const supabase = await criarClienteServidor();
  let q = supabase
    .from("notificacoes")
    .select("id, tipo, severidade, titulo, mensagem, link, lida, resolvida, criado_em, clientes(nome_fantasia)")
    .order("criado_em", { ascending: false })
    .limit(200);
  if (ver === "abertas") q = q.eq("resolvida", false);
  if (sev) q = q.eq("severidade", sev);
  const { data } = await q;
  const itens = data ?? [];
  const filtro = (params: Record<string, string | undefined>) =>
    `?${new URLSearchParams(Object.entries({ ver, sev, ...params }).filter(([, v]) => v) as [string, string][])}`;

  return (
    <>
      <CabecalhoPagina
        titulo="Notificações"
        descricao="Alertas das contas e avisos do sistema. Alertas se resolvem sozinhos quando a condição some."
        acoes={
          <form action={marcarTodasLidas}>
            <Botao variante="contorno" tamanho="peq">
              Marcar todas como lidas
            </Botao>
          </form>
        }
      />
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        {[
          ["abertas", "Abertas"],
          ["todas", "Todas"],
        ].map(([v, r]) => (
          <Link
            key={v}
            href={filtro({ ver: v })}
            className={variantesBotao({ variante: ver === v ? "ouro" : "fantasma", tamanho: "peq" })}
          >
            {r}
          </Link>
        ))}
        <span className="mx-2 border-l border-white/10" />
        {(Object.keys(SEV) as (keyof typeof SEV)[]).map((s) => (
          <Link
            key={s}
            href={filtro({ sev: sev === s ? undefined : s })}
            className={variantesBotao({ variante: sev === s ? "contorno" : "fantasma", tamanho: "peq" })}
          >
            {SEV[s].rotulo}
          </Link>
        ))}
      </div>
      {itens.length === 0 ? (
        <Cartao>
          <DescricaoCartao>Nenhuma notificação aqui. Tudo em ordem.</DescricaoCartao>
        </Cartao>
      ) : (
        <div className="space-y-2">
          {itens.map((n) => {
            const s = SEV[n.severidade as keyof typeof SEV] ?? SEV.info;
            return (
              <Cartao
                key={n.id}
                className={cn("flex flex-wrap items-start justify-between gap-3 p-4", n.lida && "opacity-70")}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Selo cor={s.cor}>{s.rotulo}</Selo>
                    {n.resolvida && <Selo>Resolvida</Selo>}
                    <span className="text-xs text-zinc-500">{formatarDataHora(n.criado_em)}</span>
                  </div>
                  <div className="mt-1 text-sm text-zinc-100">{n.titulo}</div>
                  {n.mensagem && <div className="text-sm text-zinc-400">{n.mensagem}</div>}
                  {n.link && (
                    <Link href={n.link} className="text-ouro-300 text-xs hover:underline">
                      Abrir →
                    </Link>
                  )}
                </div>
                <div className="flex gap-1">
                  {!n.lida && (
                    <form action={atualizarNotificacao}>
                      <input type="hidden" name="id" value={n.id} />
                      <input type="hidden" name="acao" value="lida" />
                      <Botao variante="fantasma" tamanho="peq">
                        Lida
                      </Botao>
                    </form>
                  )}
                  {!n.resolvida && (
                    <form action={atualizarNotificacao}>
                      <input type="hidden" name="id" value={n.id} />
                      <input type="hidden" name="acao" value="resolver" />
                      <Botao variante="contorno" tamanho="peq">
                        Resolver
                      </Botao>
                    </form>
                  )}
                </div>
              </Cartao>
            );
          })}
        </div>
      )}
    </>
  );
}

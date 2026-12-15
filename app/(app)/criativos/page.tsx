import { CabecalhoPagina } from "@/components/app/cabecalho";
import { Selo } from "@/components/ui/badge";
import { Cartao, DescricaoCartao } from "@/components/ui/card";
import { exigirPerfil } from "@/lib/auth";
import { formatarData } from "@/lib/formato";
import { criarClienteServidor } from "@/lib/supabase/server";

type ItemFila = {
  pedido_id: string;
  cliente_nome: string;
  formato: string;
  quantidade: number;
  prazo: string | null;
  status: string;
};

export default async function FilaCriativos() {
  const perfil = await exigirPerfil(["admin", "gestor_trafego", "editor"]);
  const supabase = await criarClienteServidor();

  // O editor usa a função que só devolve o nome do cliente e o pedido (seção 3)
  const itens: ItemFila[] =
    perfil.papel === "editor"
      ? (((await supabase.rpc("fila_editor")).data ?? []) as ItemFila[])
      : (
          (
            await supabase
              .from("pedidos_criativo")
              .select("id, formato, quantidade, prazo, status, clientes(nome_fantasia)")
              .neq("status", "rascunho")
              .order("prazo", { nullsFirst: false })
          ).data ?? []
        ).map((p) => ({
          pedido_id: p.id,
          cliente_nome: (p.clientes as unknown as { nome_fantasia: string } | null)?.nome_fantasia ?? "",
          formato: p.formato,
          quantidade: p.quantidade,
          prazo: p.prazo,
          status: p.status,
        }));

  return (
    <>
      <CabecalhoPagina
        titulo="Fila de criativos"
        descricao={perfil.papel === "editor" ? "Seus pedidos de criativo." : "Pedidos de criativo da sua carteira."}
      />
      {itens.length === 0 ? (
        <Cartao>
          <DescricaoCartao>
            Nenhum pedido na fila. O kanban completo, com upload e aprovação, chega na Fase 2.
          </DescricaoCartao>
        </Cartao>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {itens.map((i) => (
            <Cartao key={i.pedido_id}>
              <div className="flex items-center justify-between">
                <span className="text-zinc-100">{i.cliente_nome}</span>
                <Selo cor="ouro">{i.status.replaceAll("_", " ")}</Selo>
              </div>
              <DescricaoCartao className="mt-1">
                {i.quantidade} × {i.formato} {i.prazo ? `· prazo ${formatarData(i.prazo)}` : ""}
              </DescricaoCartao>
            </Cartao>
          ))}
        </div>
      )}
    </>
  );
}

import { CabecalhoPagina } from "@/components/app/cabecalho";
import { Selo } from "@/components/ui/badge";
import { Botao } from "@/components/ui/button";
import { Cartao, DescricaoCartao, TituloCartao } from "@/components/ui/card";
import { exigirPerfil } from "@/lib/auth";
import { NOME_PAPEL, type Papel } from "@/lib/papeis";
import { criarClienteServidor } from "@/lib/supabase/server";
import { alternarAtivo } from "./acoes";
import { FormularioConvite } from "./convite";

export default async function PaginaConfiguracoes() {
  const eu = await exigirPerfil(["admin"]);
  const supabase = await criarClienteServidor();
  const [{ data: usuarios }, { data: configs }] = await Promise.all([
    supabase.from("perfis").select("id, nome, email, papel, ativo").order("nome"),
    supabase.from("configuracoes").select("chave, valor, descricao").not("chave", "like", "saude.%").order("chave"),
  ]);
  const modoEnvio = process.env.MODO_ENVIO === "producao" ? "produção" : "teste";

  return (
    <>
      <CabecalhoPagina titulo="Configurações" descricao="Usuários, padrões e modo de envio." />

      <Cartao className="mb-6">
        <div className="flex flex-wrap items-center gap-3">
          <TituloCartao>Modo de envio</TituloCartao>
          <Selo cor={modoEnvio === "teste" ? "amarelo" : "verde"}>{modoEnvio}</Selo>
        </div>
        <DescricaoCartao className="mt-1">
          Em teste, toda mensagem vai para o contato de teste. Só muda para produção pela variável MODO_ENVIO na Vercel.
        </DescricaoCartao>
      </Cartao>

      <Cartao className="mb-6">
        <TituloCartao className="mb-4">Convidar usuário</TituloCartao>
        <FormularioConvite />
      </Cartao>

      <Cartao className="mb-6 overflow-x-auto">
        <TituloCartao className="mb-4">Usuários</TituloCartao>
        <table className="w-full min-w-[560px] text-sm">
          <thead className="text-left text-xs tracking-wide text-zinc-500 uppercase">
            <tr>
              <th className="pb-2">Nome</th>
              <th className="pb-2">E-mail</th>
              <th className="pb-2">Papel</th>
              <th className="pb-2">Situação</th>
              <th />
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {(usuarios ?? []).map((u) => (
              <tr key={u.id}>
                <td className="py-2.5 text-zinc-100">{u.nome}</td>
                <td className="py-2.5 text-zinc-400">{u.email}</td>
                <td className="py-2.5">{NOME_PAPEL[u.papel as Papel]}</td>
                <td className="py-2.5">
                  <Selo cor={u.ativo ? "verde" : "cinza"}>{u.ativo ? "Ativo" : "Desativado"}</Selo>
                </td>
                <td className="py-2.5 text-right">
                  {u.id !== eu.id && (
                    <form action={alternarAtivo}>
                      <input type="hidden" name="id" value={u.id} />
                      <Botao variante="fantasma" tamanho="peq">
                        {u.ativo ? "Desativar" : "Reativar"}
                      </Botao>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Cartao>

      <Cartao>
        <TituloCartao>Padrões do sistema</TituloCartao>
        <DescricaoCartao className="mt-1 mb-4">
          Leitura nesta fase. A edição de cada padrão entra junto com a função que o usa.
        </DescricaoCartao>
        <div className="space-y-3">
          {(configs ?? []).map((c) => (
            <details key={c.chave} className="bg-preto-950/60 rounded-md border border-white/5 p-3">
              <summary className="text-ouro-200 cursor-pointer text-sm">
                {c.chave} <span className="text-zinc-500">— {c.descricao}</span>
              </summary>
              <pre className="mt-3 overflow-x-auto text-xs text-zinc-300">{JSON.stringify(c.valor, null, 2)}</pre>
            </details>
          ))}
        </div>
      </Cartao>
    </>
  );
}

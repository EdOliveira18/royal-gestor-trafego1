import Link from "next/link";
import { CabecalhoPagina } from "@/components/app/cabecalho";
import { Cartao, DescricaoCartao, TituloCartao } from "@/components/ui/card";
import { Selo } from "@/components/ui/badge";
import { exigirPerfil } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";

export default async function Inicio() {
  const perfil = await exigirPerfil(["admin", "gestor_trafego", "cs"]);
  const supabase = await criarClienteServidor();

  const [clientes, alertas, resumos] = await Promise.all([
    supabase.from("clientes").select("status"),
    supabase.from("notificacoes").select("severidade").eq("resolvida", false),
    supabase
      .from("mensagens_cliente")
      .select("id", { count: "exact", head: true })
      .eq("tipo", "resumo_diario")
      .eq("status", "rascunho"),
  ]);

  const porStatus = (s: string) => (clientes.data ?? []).filter((c) => c.status === s).length;
  const porSeveridade = (s: string) => (alertas.data ?? []).filter((a) => a.severidade === s).length;

  return (
    <>
      <CabecalhoPagina titulo={`Olá, ${perfil.nome.split(" ")[0]}`} descricao="Resumo da sua carteira hoje." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Cartao>
          <DescricaoCartao>Clientes ativos</DescricaoCartao>
          <div className="font-titulo text-ouro-100 mt-2 text-4xl">{porStatus("ativo")}</div>
          <div className="mt-1 text-xs text-zinc-500">{porStatus("onboarding")} em onboarding</div>
        </Cartao>
        <Cartao>
          <DescricaoCartao>Alertas abertos</DescricaoCartao>
          <div className="mt-3 flex flex-wrap gap-2">
            <Selo cor="vermelho">{porSeveridade("critica")} críticos</Selo>
            <Selo cor="amarelo">{porSeveridade("alta")} altos</Selo>
            <Selo>{porSeveridade("media")} médios</Selo>
          </div>
        </Cartao>
        <Cartao>
          <DescricaoCartao>Resumos para aprovar</DescricaoCartao>
          <div className="font-titulo text-ouro-100 mt-2 text-4xl">{resumos.count ?? 0}</div>
        </Cartao>
        <Cartao>
          <DescricaoCartao>Integrações</DescricaoCartao>
          <Link href="/integracoes" className="text-ouro-300 mt-3 inline-block text-sm hover:underline">
            Ver status →
          </Link>
        </Cartao>
      </div>
      <Cartao className="mt-6">
        <TituloCartao>Fase 0 — fundação</TituloCartao>
        <DescricaoCartao className="mt-1">
          Login, papéis, banco com RLS e fila de jobs prontos. Painel da BM, alertas e resumo diário chegam na Fase 1.
        </DescricaoCartao>
      </Cartao>
    </>
  );
}

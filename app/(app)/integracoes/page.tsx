import { CabecalhoPagina } from "@/components/app/cabecalho";
import { Selo } from "@/components/ui/badge";
import { Cartao, DescricaoCartao, TituloCartao } from "@/components/ui/card";
import { exigirPerfil } from "@/lib/auth";
import { formatarDataHora } from "@/lib/formato";
import { statusIntegracoes, type EstadoIntegracao } from "@/lib/integracoes/status";
import { criarClienteServidor } from "@/lib/supabase/server";

const SELO: Record<EstadoIntegracao, { cor: "verde" | "amarelo" | "cinza" | "ouro"; texto: string }> = {
  configurada: { cor: "verde", texto: "Configurada" },
  incompleta: { cor: "amarelo", texto: "Incompleta" },
  desligada: { cor: "cinza", texto: "Desligada" },
  por_usuario: { cor: "ouro", texto: "Por usuário" },
};

export default async function PaginaIntegracoes() {
  const perfil = await exigirPerfil(["admin", "gestor_trafego", "cs"]);
  const supabase = await criarClienteServidor();
  const [{ data: tactiq }, { data: worker }] = await Promise.all([
    supabase.from("integracoes_usuario").select("status, expira_em").eq("provedor", "tactiq").maybeSingle(),
    supabase.from("configuracoes").select("valor").eq("chave", "saude.worker").maybeSingle(),
  ]);
  const ultimoCiclo = (worker?.valor as { ultimo_ciclo?: string } | null)?.ultimo_ciclo;

  return (
    <>
      <CabecalhoPagina
        titulo="Integrações"
        descricao="Status de cada conexão do sistema. Nenhum valor secreto aparece aqui."
      />
      <div className="grid gap-4 md:grid-cols-2">
        {statusIntegracoes().map((i) => (
          <Cartao key={i.chave} data-integracao={i.chave}>
            <div className="flex items-start justify-between gap-3">
              <TituloCartao>{i.nome}</TituloCartao>
              <Selo cor={SELO[i.estado].cor}>{SELO[i.estado].texto}</Selo>
            </div>
            <DescricaoCartao className="mt-2">
              {i.chave === "tactiq"
                ? `Seu Tactiq: ${tactiq?.status === "conectado" ? "conectado" : "não conectado"}. ${i.detalhe}`
                : i.detalhe}
            </DescricaoCartao>
            {perfil.papel === "admin" && i.faltando.length > 0 && (
              <p className="mt-3 font-mono text-xs text-amber-200/80">Faltando: {i.faltando.join(", ")}</p>
            )}
          </Cartao>
        ))}
        <Cartao>
          <div className="flex items-start justify-between gap-3">
            <TituloCartao>Fila de jobs</TituloCartao>
            <Selo cor={ultimoCiclo ? "verde" : "amarelo"}>{ultimoCiclo ? "Rodando" : "Sem ciclo ainda"}</Selo>
          </div>
          <DescricaoCartao className="mt-2">
            {ultimoCiclo
              ? `Último ciclo do worker: ${formatarDataHora(ultimoCiclo)}.`
              : "No plano Hobby da Vercel o worker roda uma vez por dia (03:00). No Pro, a cada minuto."}
          </DescricaoCartao>
        </Cartao>
      </div>
    </>
  );
}

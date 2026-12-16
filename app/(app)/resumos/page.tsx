import Link from "next/link";
import { CabecalhoPagina } from "@/components/app/cabecalho";
import { Selo } from "@/components/ui/badge";
import { Botao, variantesBotao } from "@/components/ui/button";
import { Cartao, DescricaoCartao } from "@/components/ui/card";
import { AreaTexto } from "@/components/ui/textarea";
import { exigirPerfil } from "@/lib/auth";
import { dataNoFuso } from "@/lib/domain/agenda";
import type { DadosResumo } from "@/lib/domain/resumo";
import { formatarBRL, formatarData, formatarDataHora } from "@/lib/formato";
import { linkWhatsapp } from "@/lib/integrations/ghl/envio";
import { criarClienteServidor } from "@/lib/supabase/server";
import { aprovar, aprovarSelecionados, gerarAgora, marcarEnviadoManual, pularHoje, salvarTexto } from "./acoes";

const STATUS: Record<string, { rotulo: string; cor: "cinza" | "ouro" | "verde" | "vermelho" | "amarelo" }> = {
  rascunho: { rotulo: "Rascunho", cor: "amarelo" },
  aprovado: { rotulo: "Aprovado, na fila", cor: "ouro" },
  enviado: { rotulo: "Enviado", cor: "verde" },
  enviado_manual: { rotulo: "Enviado manualmente", cor: "verde" },
  erro: { rotulo: "Erro no envio", cor: "vermelho" },
  descartado: { rotulo: "Descartado", cor: "cinza" },
};

export default async function PaginaResumos() {
  await exigirPerfil(["admin", "gestor_trafego"]);
  const hoje = dataNoFuso(new Date());
  const supabase = await criarClienteServidor();
  const { data } = await supabase
    .from("mensagens_cliente")
    .select("id, status, dados, texto_whatsapp, erro, enviado_em, canal, clientes(nome_fantasia, contato_whatsapp)")
    .eq("tipo", "resumo_diario")
    .eq("data_ref", hoje)
    .order("status");
  const itens = data ?? [];
  const pendentes = itens.filter((i) => i.status === "rascunho" || i.status === "erro");
  const modoTeste = process.env.MODO_ENVIO !== "producao";

  return (
    <>
      <CabecalhoPagina
        titulo="Resumos do dia"
        descricao={`${formatarData(new Date())} · ${pendentes.length} para aprovar${modoTeste ? " · MODO TESTE: tudo vai para o contato de teste" : ""}`}
        acoes={
          <form action={gerarAgora}>
            <Botao variante="contorno" tamanho="peq">
              Gerar rascunhos agora
            </Botao>
          </form>
        }
      />
      {itens.length === 0 ? (
        <Cartao>
          <DescricaoCartao>
            Nenhum resumo hoje ainda. Eles são gerados às 18h para os clientes ativos em dia de envio. Também dá para
            gerar agora pelo botão acima.
          </DescricaoCartao>
        </Cartao>
      ) : (
        <form id="lote" action={aprovarSelecionados} className="space-y-4">
          {pendentes.length > 1 && (
            <div className="flex justify-end">
              <Botao tamanho="peq">Aprovar todos os marcados</Botao>
            </div>
          )}
          {itens.map((m) => {
            const dados = m.dados as unknown as DadosResumo;
            const cliente = m.clientes as unknown as { nome_fantasia: string; contato_whatsapp: string | null } | null;
            const editavel = m.status === "rascunho" || m.status === "erro";
            const s = STATUS[m.status] ?? STATUS.rascunho!;
            return (
              <Cartao key={m.id} className={m.status === "erro" ? "border-red-500/40" : undefined}>
                <div className="mb-3 flex flex-wrap items-center gap-3">
                  {editavel && (
                    <input
                      type="checkbox"
                      name="ids"
                      value={m.id}
                      form="lote"
                      defaultChecked
                      className="accent-ouro-500 size-4"
                      aria-label="Marcar para aprovar"
                    />
                  )}
                  <span className="font-titulo text-ouro-100 text-lg">{cliente?.nome_fantasia}</span>
                  <Selo cor={s.cor}>{s.rotulo}</Selo>
                  {m.enviado_em && (
                    <span className="text-xs text-zinc-500">
                      {formatarDataHora(m.enviado_em)} · {m.canal}
                    </span>
                  )}
                </div>
                <div className="mb-3 flex flex-wrap gap-2 text-xs">
                  <Selo>Investimento {formatarBRL(dados.investimento)}</Selo>
                  <Selo>{dados.leads} leads</Selo>
                  <Selo>CPL {dados.cpl === null ? "—" : formatarBRL(dados.cpl)}</Selo>
                  {dados.melhorAnuncio && <Selo>Melhor: {dados.melhorAnuncio}</Selo>}
                </div>
                {m.erro && <p className="mb-2 text-sm text-red-300">{m.erro}</p>}
                {editavel ? (
                  <div className="space-y-2">
                    <AreaTexto
                      form={`texto-${m.id}`}
                      name="texto"
                      defaultValue={m.texto_whatsapp ?? ""}
                      className="min-h-72 font-mono text-[13px]"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Botao form={`texto-${m.id}`} variante="contorno" tamanho="peq">
                        Salvar edição
                      </Botao>
                      <Botao formAction={aprovar} name="id" value={m.id} tamanho="peq">
                        Aprovar e enviar
                      </Botao>
                      <Botao formAction={pularHoje} name="id" value={m.id} variante="fantasma" tamanho="peq">
                        Pular hoje
                      </Botao>
                      {cliente?.contato_whatsapp && (
                        <Link
                          href={linkWhatsapp(cliente.contato_whatsapp, m.texto_whatsapp ?? "")}
                          target="_blank"
                          className={variantesBotao({
                            variante: m.status === "erro" ? "ouro" : "fantasma",
                            tamanho: "peq",
                          })}
                        >
                          Enviar pelo meu WhatsApp
                        </Link>
                      )}
                      {cliente?.contato_whatsapp && (
                        <Botao
                          formAction={marcarEnviadoManual}
                          name="id"
                          value={m.id}
                          variante="fantasma"
                          tamanho="peq"
                        >
                          Já enviei manualmente
                        </Botao>
                      )}
                    </div>
                  </div>
                ) : (
                  <pre className="text-sm whitespace-pre-wrap text-zinc-300">{m.texto_whatsapp}</pre>
                )}
              </Cartao>
            );
          })}
        </form>
      )}
      {/* Formulários de edição ficam fora do formulário de lote (HTML não permite form dentro de form) */}
      {itens.map((m) => (
        <form key={m.id} id={`texto-${m.id}`} action={salvarTexto} className="hidden">
          <input type="hidden" name="id" value={m.id} />
        </form>
      ))}
    </>
  );
}

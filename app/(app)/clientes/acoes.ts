"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { registrarAuditoria } from "@/lib/auditoria";
import { exigirPerfil } from "@/lib/auth";
import { CadastroCliente, mencionaValorDeContrato } from "@/lib/domain/cliente";
import { dataNoFuso } from "@/lib/domain/agenda";
import { criarClienteServidor } from "@/lib/supabase/server";

export type EstadoForm = {
  erro?: string;
  ok?: string;
  campos?: Record<string, string>;
  valores?: Record<string, string>;
};

/** Devolve o que foi digitado para o formulário não ser apagado quando dá erro (React 19 limpa o form). */
function digitado(form: FormData): Record<string, string> {
  return Object.fromEntries(
    [...form.entries()].filter(([k, v]) => !k.startsWith("$") && typeof v === "string"),
  ) as Record<string, string>;
}

function primeiroErro(e: z.ZodError): EstadoForm {
  const campos: Record<string, string> = {};
  for (const i of e.issues) campos[String(i.path[0])] ??= i.message;
  return { erro: "Confira os campos destacados.", campos };
}

async function auditar(usuarioId: string, acao: string, entidadeId: string, depois: unknown) {
  // Auditoria é obrigatória para escrita externa; aqui é interna, então falha de auditoria não bloqueia a tela
  await registrarAuditoria({ usuarioId, acao, entidade: "clientes", entidadeId, depois }).catch(() => undefined);
}

export async function salvarCliente(id: string | null, _: EstadoForm, form: FormData): Promise<EstadoForm> {
  const perfil = await exigirPerfil(["admin", "gestor_trafego"]);
  const dados = CadastroCliente.safeParse(Object.fromEntries(form));
  if (!dados.success) return primeiroErro(dados.error);
  if (mencionaValorDeContrato(dados.data.observacoes)) {
    return {
      erro: "Valor de contrato não pode ser registrado no sistema. Tire esse trecho das observações.",
      campos: { observacoes: "Sem valor de contrato" },
    };
  }
  // Gestor só cria/edita clientes atribuídos a ele (a RLS garante também)
  const registro = {
    ...dados.data,
    gestor_trafego_id: perfil.papel === "gestor_trafego" ? perfil.id : dados.data.gestor_trafego_id,
  };
  const supabase = await criarClienteServidor();

  if (!id) {
    const { data, error } = await supabase.from("clientes").insert(registro).select("id").single();
    if (error)
      return {
        erro:
          error.code === "23505"
            ? "Já existe um cliente com esse código."
            : `Não foi possível salvar: ${error.message}`,
      };
    await supabase.from("briefings_cliente").insert({ cliente_id: data.id });
    await auditar(perfil.id, "cliente.criar", data.id, { codigo: registro.codigo });
    redirect(`/clientes/${data.id}?aba=cadastro`);
  }
  const { error } = await supabase.from("clientes").update(registro).eq("id", id);
  if (error)
    return {
      erro:
        error.code === "23505" ? "Já existe um cliente com esse código." : `Não foi possível salvar: ${error.message}`,
    };
  await auditar(perfil.id, "cliente.editar", id, { codigo: registro.codigo, status: registro.status });
  revalidatePath(`/clientes/${id}`);
  return { ok: "Cadastro salvo." };
}

const Briefing = z.object({
  diferenciais: z.string().trim().max(4000).optional(),
  tempo_mercado: z.string().trim().max(200).optional(),
  projetos_entregues: z.string().trim().max(200).optional(),
  garantia: z.string().trim().max(500).optional(),
  fabrica_propria: z.preprocess((v) => v === "on", z.boolean()),
  cidades_atendidas: z.string().optional(),
  perfil_cliente_ideal: z.string().trim().max(2000).optional(),
  ambientes_foco: z.string().optional(),
  provas: z.string().trim().max(4000).optional(),
  restricoes: z.string().trim().max(4000).optional(),
  links_fotos: z.string().optional(),
});
const lista = (s: string | undefined, sep: RegExp) =>
  (s ?? "")
    .split(sep)
    .map((x) => x.trim())
    .filter(Boolean);

export async function salvarBriefing(clienteId: string, _: EstadoForm, form: FormData): Promise<EstadoForm> {
  const perfil = await exigirPerfil(["admin", "gestor_trafego", "cs"]);
  const valores = digitado(form);
  const d = Briefing.safeParse(Object.fromEntries(form));
  if (!d.success) return { ...primeiroErro(d.error), valores };
  const textos = [d.data.diferenciais, d.data.provas, d.data.restricoes, d.data.perfil_cliente_ideal];
  if (textos.some(mencionaValorDeContrato))
    return { erro: "Valor de contrato não pode ser registrado no sistema.", valores };
  const supabase = await criarClienteServidor();
  const { error } = await supabase.from("briefings_cliente").upsert(
    {
      cliente_id: clienteId,
      ...d.data,
      cidades_atendidas: lista(d.data.cidades_atendidas, /[,;\n]/),
      ambientes_foco: lista(d.data.ambientes_foco, /[,;\n]/),
      links_fotos: lista(d.data.links_fotos, /\s+/),
    },
    { onConflict: "cliente_id" },
  );
  if (error) return { erro: `Não foi possível salvar: ${error.message}`, valores };
  await auditar(perfil.id, "briefing.editar", clienteId, null);
  revalidatePath(`/clientes/${clienteId}`);
  return { ok: "Briefing salvo." };
}

export async function adicionarNota(clienteId: string, _: EstadoForm, form: FormData): Promise<EstadoForm> {
  const perfil = await exigirPerfil(["admin", "gestor_trafego"]);
  const texto = z.string().trim().min(3, "Escreva a nota.").max(1000).safeParse(form.get("texto"));
  if (!texto.success) return { erro: texto.error.issues[0]?.message, valores: digitado(form) };
  if (mencionaValorDeContrato(texto.data))
    return { erro: "Valor de contrato não pode ser registrado no sistema.", valores: digitado(form) };
  const supabase = await criarClienteServidor();
  const { error } = await supabase
    .from("notas_gestor")
    .insert({ cliente_id: clienteId, data: dataNoFuso(new Date()), texto: texto.data, autor_id: perfil.id });
  if (error) return { erro: `Não foi possível salvar: ${error.message}` };
  revalidatePath(`/clientes/${clienteId}`);
  revalidatePath("/resumos");
  return { ok: "Nota salva. Ela entra no resumo de hoje." };
}

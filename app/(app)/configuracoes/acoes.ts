"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { registrarAuditoria } from "@/lib/auditoria";
import { exigirPerfil } from "@/lib/auth";
import { PAPEIS } from "@/lib/papeis";
import { criarClienteAdmin } from "@/lib/supabase/admin";

export type EstadoConvite = { erro?: string; ok?: string };

const convite = z.object({
  nome: z.string().trim().min(2, "Informe o nome."),
  email: z.string().trim().toLowerCase().email("E-mail inválido."),
  papel: z.enum(PAPEIS),
});

/** Convida um usuário (só admin). O perfil nasce com o papel escolhido aqui, nunca pelo próprio usuário. */
export async function convidarUsuario(_: EstadoConvite, form: FormData): Promise<EstadoConvite> {
  const admin = await exigirPerfil(["admin"]);
  const dados = convite.safeParse(Object.fromEntries(form));
  if (!dados.success) return { erro: dados.error.issues[0]?.message };

  const db = criarClienteAdmin();
  const { data, error } = await db.auth.admin.inviteUserByEmail(dados.data.email, {
    redirectTo: `${process.env.APP_URL}/auth/callback`,
    data: { nome: dados.data.nome },
  });
  if (error || !data.user) return { erro: `Não foi possível convidar: ${error?.message ?? "sem usuário"}` };

  const { error: erroPerfil } = await db.from("perfis").upsert({
    id: data.user.id,
    nome: dados.data.nome,
    email: dados.data.email,
    papel: dados.data.papel,
    ativo: true,
  });
  if (erroPerfil) return { erro: `Convite enviado, mas o perfil falhou: ${erroPerfil.message}` };

  await registrarAuditoria({
    usuarioId: admin.id,
    acao: "usuario.convidar",
    entidade: "perfis",
    entidadeId: data.user.id,
    depois: { email: dados.data.email, papel: dados.data.papel },
  });
  revalidatePath("/configuracoes");
  return { ok: `Convite enviado para ${dados.data.email}.` };
}

/** Ativa ou desativa um usuário. Desativado perde o acesso na hora (RLS). */
export async function alternarAtivo(form: FormData) {
  const admin = await exigirPerfil(["admin"]);
  const id = z.string().uuid().parse(form.get("id"));
  if (id === admin.id) return; // ninguém se desativa sozinho
  const db = criarClienteAdmin();
  const { data: antes } = await db.from("perfis").select("ativo").eq("id", id).single();
  if (!antes) return;
  await db.from("perfis").update({ ativo: !antes.ativo }).eq("id", id);
  await registrarAuditoria({
    usuarioId: admin.id,
    acao: antes.ativo ? "usuario.desativar" : "usuario.ativar",
    entidade: "perfis",
    entidadeId: id,
    antes,
    depois: { ativo: !antes.ativo },
  });
  revalidatePath("/configuracoes");
}

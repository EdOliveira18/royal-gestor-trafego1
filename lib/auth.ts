import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { criarClienteServidor } from "@/lib/supabase/server";
import type { Papel } from "@/lib/papeis";

export type Perfil = {
  id: string;
  nome: string;
  email: string;
  papel: Papel;
  ativo: boolean;
};

/** Usuário logado + perfil ativo. Memorizado por requisição. */
export const obterPerfil = cache(async (): Promise<Perfil | null> => {
  const supabase = await criarClienteServidor();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) return null;
  const { data: perfil } = await supabase
    .from("perfis")
    .select("id, nome, email, papel, ativo")
    .eq("id", id)
    .maybeSingle();
  if (!perfil || !perfil.ativo) return null;
  return perfil as Perfil;
});

/** Exige login (e opcionalmente um dos papéis). Redireciona quando não pode. */
export async function exigirPerfil(papeis?: readonly Papel[]): Promise<Perfil> {
  const perfil = await obterPerfil();
  if (!perfil) redirect("/login?erro=sem-perfil");
  if (papeis && !papeis.includes(perfil.papel)) redirect(perfil.papel === "editor" ? "/criativos" : "/");
  return perfil;
}

"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { criarClienteServidor } from "@/lib/supabase/server";

const esquema = z
  .object({ senha: z.string().min(10, "Use pelo menos 10 caracteres."), confirmacao: z.string() })
  .refine((d) => d.senha === d.confirmacao, { message: "As senhas não conferem.", path: ["confirmacao"] });

export async function definirSenha(_: { erro?: string }, form: FormData): Promise<{ erro?: string }> {
  const dados = esquema.safeParse({ senha: form.get("senha"), confirmacao: form.get("confirmacao") });
  if (!dados.success) return { erro: dados.error.issues[0]?.message };
  const supabase = await criarClienteServidor();
  const { error } = await supabase.auth.updateUser({ password: dados.data.senha });
  if (error) return { erro: "Não foi possível salvar a senha. Tente de novo." };
  redirect("/");
}

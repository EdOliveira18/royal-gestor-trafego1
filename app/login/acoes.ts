"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { criarClienteServidor } from "@/lib/supabase/server";

export type EstadoLogin = { erro?: string; aviso?: string };

const credenciais = z.object({
  email: z.string().trim().email("Informe um e-mail válido."),
  senha: z.string().min(1, "Informe a senha."),
});

export async function entrarComSenha(_: EstadoLogin, form: FormData): Promise<EstadoLogin> {
  const dados = credenciais.safeParse({ email: form.get("email"), senha: form.get("senha") });
  if (!dados.success) return { erro: dados.error.issues[0]?.message };
  const supabase = await criarClienteServidor();
  const { error } = await supabase.auth.signInWithPassword({ email: dados.data.email, password: dados.data.senha });
  if (error) return { erro: "E-mail ou senha incorretos." };
  redirect("/");
}

export async function entrarComLink(_: EstadoLogin, form: FormData): Promise<EstadoLogin> {
  const email = z.string().trim().email().safeParse(form.get("email"));
  if (!email.success) return { erro: "Informe um e-mail válido." };
  const supabase = await criarClienteServidor();
  // shouldCreateUser: false — não existe cadastro público, só convite
  await supabase.auth.signInWithOtp({
    email: email.data,
    options: { shouldCreateUser: false, emailRedirectTo: `${process.env.APP_URL ?? ""}/auth/confirmar` },
  });
  // Mesma resposta exista ou não o e-mail, para não revelar quem tem acesso
  return { aviso: "Se o e-mail tiver acesso, o link chega em instantes." };
}

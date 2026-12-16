"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirPerfil } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";

/** A RLS só deixa cada um mexer nas próprias notificações. */
export async function atualizarNotificacao(form: FormData) {
  await exigirPerfil();
  const id = z.string().uuid().parse(form.get("id"));
  const acao = z.enum(["lida", "resolver"]).parse(form.get("acao"));
  const supabase = await criarClienteServidor();
  await supabase
    .from("notificacoes")
    .update(acao === "lida" ? { lida: true } : { lida: true, resolvida: true })
    .eq("id", id);
  revalidatePath("/notificacoes");
  revalidatePath("/");
}

export async function marcarTodasLidas() {
  const perfil = await exigirPerfil();
  const supabase = await criarClienteServidor();
  await supabase.from("notificacoes").update({ lida: true }).eq("usuario_id", perfil.id).eq("lida", false);
  revalidatePath("/notificacoes");
}

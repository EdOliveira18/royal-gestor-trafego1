import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Cliente com a service role: ignora RLS. Só para jobs, agendamentos e ações
 * administrativas já autorizadas no código (ex.: convite de usuário pelo admin).
 */
export function criarClienteAdmin() {
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!chave) throw new Error("SUPABASE_SERVICE_ROLE_KEY não configurada.");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, chave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

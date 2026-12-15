import { createBrowserClient } from "@supabase/ssr";

/** Cliente do navegador: só chave publishable/anon, sempre com RLS. */
export function criarClienteNavegador() {
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
}

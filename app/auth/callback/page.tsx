"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { criarClienteNavegador } from "@/lib/supabase/client";

/**
 * Convites e links mágicos com o modelo de e-mail padrão do Supabase devolvem a sessão
 * no fragmento da URL (#access_token=...), que o servidor não enxerga. Esta página grava a sessão.
 */
export default function Callback() {
  const router = useRouter();
  const [erro, setErro] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const access_token = params.get("access_token");
    const refresh_token = params.get("refresh_token");
    const tipo = params.get("type");
    if (!access_token || !refresh_token) {
      router.replace("/login?erro=link-invalido");
      return;
    }
    criarClienteNavegador()
      .auth.setSession({ access_token, refresh_token })
      .then(({ error }) => {
        if (error) return setErro(true);
        window.history.replaceState(null, "", window.location.pathname);
        router.replace(tipo === "invite" || tipo === "recovery" ? "/definir-senha" : "/");
      });
  }, [router]);

  return (
    <main className="grid min-h-dvh place-items-center p-4 text-sm text-zinc-400">
      {erro ? "Não foi possível confirmar o acesso. Peça um novo convite." : "Confirmando seu acesso…"}
    </main>
  );
}

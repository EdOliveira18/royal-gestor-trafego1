import type { Metadata } from "next";
import { Marca } from "@/components/app/marca";
import { Cartao } from "@/components/ui/card";
import { FormularioLogin } from "./formulario";

export const metadata: Metadata = { title: "Entrar" };

const MENSAGENS: Record<string, string> = {
  "sem-perfil": "Seu acesso ainda não foi liberado ou foi desativado. Fale com a diretoria.",
  "link-invalido": "O link expirou ou já foi usado. Peça um novo.",
};

export default async function PaginaLogin({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <div className="animate-surgir w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Marca />
        </div>
        <Cartao>
          <h1 className="font-titulo text-ouro-100 mb-1 text-2xl">Entrar</h1>
          <p className="mb-6 text-sm text-zinc-400">Acesso exclusivo da equipe Royal, por convite.</p>
          {erro && MENSAGENS[erro] && (
            <p
              role="alert"
              className="mb-4 rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200"
            >
              {MENSAGENS[erro]}
            </p>
          )}
          <FormularioLogin />
        </Cartao>
      </div>
    </main>
  );
}

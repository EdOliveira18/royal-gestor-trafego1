import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Marca } from "@/components/app/marca";
import { NavegacaoCelular, NavegacaoLateral } from "@/components/app/navegacao";
import { exigirPerfil } from "@/lib/auth";
import { menuDoPapel, NOME_PAPEL, podeAcessar } from "@/lib/papeis";

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const perfil = await exigirPerfil();
  const caminho = (await headers()).get("x-caminho") ?? "/";
  if (!podeAcessar(perfil.papel, caminho)) redirect(perfil.papel === "editor" ? "/criativos" : "/");
  const itens = menuDoPapel(perfil.papel).map(({ href, rotulo }) => ({ href, rotulo }));

  return (
    <div className="flex min-h-dvh">
      <aside className="border-ouro-500/10 bg-preto-900/60 sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r p-4 md:flex">
        <div className="mb-8 px-2">
          <Marca />
        </div>
        <NavegacaoLateral itens={itens} />
        <div className="mt-auto border-t border-white/5 pt-4">
          <div className="px-2 text-sm text-zinc-200">{perfil.nome}</div>
          <div className="text-ouro-300/80 px-2 text-xs">{NOME_PAPEL[perfil.papel]}</div>
          <form action="/auth/sair" method="post" className="mt-3">
            <button className="hover:text-ouro-200 px-2 text-xs text-zinc-500">Sair</button>
          </form>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-ouro-500/10 flex items-center justify-between border-b px-4 py-3 md:hidden">
          <Marca compacta />
          <form action="/auth/sair" method="post">
            <button className="text-xs text-zinc-500">Sair</button>
          </form>
        </header>
        <main className="animate-surgir mx-auto w-full max-w-6xl flex-1 p-4 pb-24 md:p-8">{children}</main>
      </div>
      <NavegacaoCelular itens={itens} />
    </div>
  );
}

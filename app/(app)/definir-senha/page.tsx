import { CabecalhoPagina } from "@/components/app/cabecalho";
import { Cartao } from "@/components/ui/card";
import { exigirPerfil } from "@/lib/auth";
import { FormularioSenha } from "./formulario";

export default async function PaginaDefinirSenha() {
  await exigirPerfil();
  return (
    <>
      <CabecalhoPagina titulo="Definir senha" descricao="Crie sua senha para entrar sem precisar do link por e-mail." />
      <Cartao>
        <FormularioSenha />
      </Cartao>
    </>
  );
}

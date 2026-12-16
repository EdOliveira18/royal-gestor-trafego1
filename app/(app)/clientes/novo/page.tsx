import { CabecalhoPagina } from "@/components/app/cabecalho";
import { Cartao } from "@/components/ui/card";
import { exigirPerfil } from "@/lib/auth";
import { listarEquipe } from "@/lib/dados/clientes";
import { salvarCliente } from "../acoes";
import { FormularioCliente } from "../formulario-cliente";

export default async function NovoCliente() {
  const perfil = await exigirPerfil(["admin", "gestor_trafego"]);
  const equipe = await listarEquipe();
  return (
    <>
      <CabecalhoPagina
        titulo="Novo cliente"
        descricao="Depois de salvar, você vincula a conta de anúncio e preenche o briefing."
      />
      <Cartao>
        <FormularioCliente
          acao={salvarCliente.bind(null, null)}
          equipe={equipe}
          podeEscolherGestor={perfil.papel === "admin"}
          valores={{ status: "onboarding", raio_padrao_km: 15 }}
        />
      </Cartao>
    </>
  );
}

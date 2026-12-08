import { useNavigate } from "react-router";
import { useDados } from "../estado/DadosContext.jsx";
import { useNotificacoes } from "../estado/NotificacoesContext.jsx";
import { FormularioCampanha } from "../componentes/FormularioCampanha.jsx";

// Criar: envia POST /api/campanhas e abre os detalhes da campanha criada.
export function NovaCampanha() {
  const { criarCampanha } = useDados();
  const { notificar } = useNotificacoes();
  const navegar = useNavigate();

  async function criar(dados) {
    const criada = await criarCampanha(dados);
    notificar("Campanha \"" + criada.nome + "\" criada.");
    navegar("/campanhas/" + criada.id);
  }

  return (
    <section aria-labelledby="titulo-nova">
      <h2 id="titulo-nova">Nova campanha</h2>
      <FormularioCampanha rotuloEnviar="Criar campanha" onEnviar={criar} voltarPara="/campanhas" />
    </section>
  );
}

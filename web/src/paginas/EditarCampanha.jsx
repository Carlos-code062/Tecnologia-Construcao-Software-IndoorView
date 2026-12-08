import { Link, useNavigate, useParams } from "react-router";
import { useDados } from "../estado/DadosContext.jsx";
import { useNotificacoes } from "../estado/NotificacoesContext.jsx";
import { useCampanha } from "./useCampanha.js";
import { Carregando, MensagemErro } from "../componentes/Estados.jsx";
import { FormularioCampanha } from "../componentes/FormularioCampanha.jsx";

// Editar: consulta a campanha, preenche o mesmo formulário da criação e envia PUT /api/campanhas/:id.
export function EditarCampanha() {
  const { id } = useParams();
  const { campanha, carregando, erro, consultar } = useCampanha(id);
  const { atualizarCampanha } = useDados();
  const { notificar } = useNotificacoes();
  const navegar = useNavigate();

  async function salvar(dados) {
    const atualizada = await atualizarCampanha(campanha.id, dados);
    notificar("Alterações de \"" + atualizada.nome + "\" salvas.");
    navegar("/campanhas/" + atualizada.id);
  }

  if (carregando) return <Carregando texto="Carregando campanha..." />;
  if (erro) {
    return (
      <section>
        <h2>Editar campanha</h2>
        <MensagemErro erro={erro} onTentarNovamente={erro.status === 404 ? undefined : consultar} />
        <Link to="/campanhas">Voltar para a lista de campanhas</Link>
      </section>
    );
  }

  return (
    <section aria-labelledby="titulo-editar">
      <h2 id="titulo-editar">Editar campanha</h2>
      <FormularioCampanha
        campanha={campanha}
        rotuloEnviar="Salvar alterações"
        onEnviar={salvar}
        voltarPara={"/campanhas/" + campanha.id}
      />
    </section>
  );
}

import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useDados } from "../estado/DadosContext.jsx";
import { useNotificacoes } from "../estado/NotificacoesContext.jsx";
import { useCampanha } from "./useCampanha.js";
import { Carregando, MensagemErro } from "../componentes/Estados.jsx";
import { EtiquetaStatus } from "../componentes/EtiquetaStatus.jsx";
import { ConfirmarExclusao } from "../componentes/ConfirmarExclusao.jsx";
import { formatarData } from "../dominio/regras.js";

// Visualizar e excluir uma campanha.
export function DetalheCampanha() {
  const { id } = useParams();
  const { campanha, carregando, erro, consultar } = useCampanha(id);
  const { excluirCampanha } = useDados();
  const { notificar } = useNotificacoes();
  const navegar = useNavigate();
  const [confirmando, setConfirmando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const [erroExclusao, setErroExclusao] = useState(null);

  async function excluir() {
    setExcluindo(true);
    setErroExclusao(null);
    try {
      await excluirCampanha(campanha.id);
      notificar("Campanha \"" + campanha.nome + "\" excluída.");
      navegar("/campanhas");
    } catch (falha) {
      setErroExclusao(falha);
      setConfirmando(false);
    } finally {
      setExcluindo(false);
    }
  }

  if (carregando) return <Carregando texto="Carregando campanha..." />;
  if (erro) {
    return (
      <section>
        <h2>Detalhes da campanha</h2>
        <MensagemErro erro={erro} onTentarNovamente={erro.status === 404 ? undefined : consultar} />
        <Link to="/campanhas">Voltar para a lista de campanhas</Link>
      </section>
    );
  }

  return (
    <section aria-labelledby="titulo-detalhe">
      <div className="topo-pagina">
        <h2 id="titulo-detalhe">{campanha.nome}</h2>
        <div className="acoes">
          <Link className="botao" to={"/campanhas/" + campanha.id + "/editar"}>Editar</Link>
          <button type="button" className="botao botao--perigo" onClick={() => setConfirmando(true)}>Excluir</button>
          <Link className="botao botao--secundario" to="/campanhas">Voltar</Link>
        </div>
      </div>

      <article className="cartao">
        <EtiquetaStatus status={campanha.status} />
        <dl className="detalhes">
          <dt>Anunciante</dt>
          <dd>{campanha.anuncianteNome}</dd>
          <dt>Estabelecimento</dt>
          <dd>{campanha.estabelecimentoNome}</dd>
          <dt>Período</dt>
          <dd>{formatarData(campanha.inicio)} a {formatarData(campanha.fim)}</dd>
          <dt>Descrição</dt>
          <dd>{campanha.descricao || "Sem descrição."}</dd>
          <dt>Código</dt>
          <dd>{campanha.id}</dd>
          <dt>Última alteração</dt>
          <dd>{new Date(campanha.atualizadoEm).toLocaleString("pt-BR")}</dd>
        </dl>
        <Link to={"/campanhas?anuncianteId=" + campanha.anuncianteId}>
          Ver todas as campanhas de {campanha.anuncianteNome}
        </Link>
      </article>

      {erroExclusao && <MensagemErro erro={erroExclusao} />}

      <ConfirmarExclusao
        aberta={confirmando}
        titulo="Excluir campanha?"
        ocupado={excluindo}
        onConfirmar={excluir}
        onCancelar={() => setConfirmando(false)}
      >
        <p>A campanha "{campanha.nome}" será removida do banco de dados. Essa ação não pode ser desfeita.</p>
      </ConfirmarExclusao>
    </section>
  );
}

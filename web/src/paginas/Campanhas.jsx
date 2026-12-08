import { useMemo } from "react";
import { Link, useSearchParams } from "react-router";
import { useDados } from "../estado/DadosContext.jsx";
import { CartaoCampanha } from "../componentes/CartaoCampanha.jsx";
import { FiltrosCampanhas } from "../componentes/FiltrosCampanhas.jsx";
import { ConteudoDaLista, ListaVazia } from "../componentes/Estados.jsx";
import { normalizar } from "../dominio/regras.js";

const CAMPOS_FILTRO = ["busca", "status", "anuncianteId", "estabelecimentoId"];

// Consulta: lista as campanhas do estado global e aplica os filtros.
// Os filtros ficam na URL (?status=ativa), então o endereço pode ser salvo ou compartilhado.
export function Campanhas() {
  const { campanhas, anunciantes, estabelecimentos, carregar } = useDados();
  const [parametros, setParametros] = useSearchParams();
  const filtros = Object.fromEntries(CAMPOS_FILTRO.map(campo => [campo, parametros.get(campo) ?? ""]));

  function alterarFiltros(novos) {
    setParametros(Object.fromEntries(Object.entries(novos).filter(([, valor]) => valor !== "")), { replace: true });
  }

  const filtradas = useMemo(() => {
    const termo = normalizar(filtros.busca);
    return campanhas.lista.filter(c =>
      (!termo || normalizar(c.nome + " " + c.anuncianteNome).includes(termo)) &&
      (!filtros.status || c.status === filtros.status) &&
      (!filtros.anuncianteId || String(c.anuncianteId) === filtros.anuncianteId) &&
      (!filtros.estabelecimentoId || String(c.estabelecimentoId) === filtros.estabelecimentoId)
    );
  }, [campanhas.lista, filtros.busca, filtros.status, filtros.anuncianteId, filtros.estabelecimentoId]);

  return (
    <section aria-labelledby="titulo-campanhas">
      <div className="topo-pagina">
        <h2 id="titulo-campanhas">Campanhas cadastradas</h2>
        <div className="acoes">
          <button type="button" className="botao botao--secundario" onClick={() => carregar("campanhas")}
            disabled={campanhas.situacao === "carregando"}>
            Atualizar lista
          </button>
          <Link className="botao" to="/campanhas/nova">Nova campanha</Link>
        </div>
      </div>

      <FiltrosCampanhas
        filtros={filtros}
        anunciantes={anunciantes.lista}
        estabelecimentos={estabelecimentos.lista}
        onAlterar={alterarFiltros}
        onLimpar={() => alterarFiltros({})}
      />

      <ConteudoDaLista dados={campanhas} onTentarNovamente={() => carregar("campanhas")} textoCarregando="Carregando campanhas...">
        <p className="resultado" role="status">
          {filtradas.length === 1 ? "1 campanha encontrada." : filtradas.length + " campanhas encontradas."}
        </p>
        {filtradas.length ? (
          <div className="grade">
            {filtradas.map(c => <CartaoCampanha key={c.id} campanha={c} />)}
          </div>
        ) : campanhas.lista.length ? (
          <ListaVazia>Nenhuma campanha corresponde aos filtros. Ajuste a pesquisa ou clique em Limpar filtros.</ListaVazia>
        ) : (
          <ListaVazia>Nenhuma campanha cadastrada. <Link to="/campanhas/nova">Crie a primeira campanha.</Link></ListaVazia>
        )}
      </ConteudoDaLista>
    </section>
  );
}

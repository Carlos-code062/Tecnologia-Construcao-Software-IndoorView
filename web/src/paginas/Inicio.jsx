import { Link } from "react-router";
import { useDados } from "../estado/DadosContext.jsx";
import { CartaoCampanha } from "../componentes/CartaoCampanha.jsx";
import { ConteudoDaLista, ListaVazia } from "../componentes/Estados.jsx";

function Indicador({ titulo, valor }) {
  return (
    <article className="cartao indicador">
      <h3>{titulo}</h3>
      <strong>{valor}</strong>
    </article>
  );
}

export function Inicio() {
  const { campanhas, anunciantes, estabelecimentos, carregar } = useDados();
  const pronto = [campanhas, anunciantes, estabelecimentos].every(d => d.situacao === "pronto");
  const comErro = [campanhas, anunciantes, estabelecimentos].find(d => d.situacao === "erro");
  const recentes = [...campanhas.lista].sort((a, b) => b.criadoEm.localeCompare(a.criadoEm)).slice(0, 2);

  return (
    <>
      <section aria-labelledby="titulo-visao">
        <h2 id="titulo-visao">Visão geral</h2>
        <ConteudoDaLista
          dados={comErro ?? (pronto ? campanhas : { situacao: "carregando" })}
          onTentarNovamente={() => ["campanhas", "anunciantes", "estabelecimentos"].forEach(carregar)}
          textoCarregando="Carregando indicadores..."
        >
          <div className="grade grade--4">
            <Indicador titulo="Campanhas ativas" valor={campanhas.lista.filter(c => c.status === "ativa").length} />
            <Indicador titulo="Campanhas cadastradas" valor={campanhas.lista.length} />
            <Indicador titulo="Anunciantes" valor={anunciantes.lista.length} />
            <Indicador titulo="Estabelecimentos" valor={estabelecimentos.lista.length} />
          </div>
        </ConteudoDaLista>
      </section>

      <section aria-labelledby="titulo-recentes">
        <div className="topo-pagina">
          <h2 id="titulo-recentes">Campanhas recentes</h2>
          <Link className="botao" to="/campanhas/nova">Nova campanha</Link>
        </div>
        <ConteudoDaLista dados={campanhas} onTentarNovamente={() => carregar("campanhas")}>
          {recentes.length ? (
            <div className="grade grade--2">
              {recentes.map(c => <CartaoCampanha key={c.id} campanha={c} />)}
            </div>
          ) : (
            <ListaVazia>Nenhuma campanha cadastrada ainda.</ListaVazia>
          )}
        </ConteudoDaLista>
      </section>
    </>
  );
}

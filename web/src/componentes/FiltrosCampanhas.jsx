import { Campo } from "./Campo.jsx";

/*
 * Filtros da listagem. É um componente "controlado": não guarda estado próprio.
 * Recebe os filtros atuais do pai (props) e avisa cada mudança por onAlterar.
 */
export function FiltrosCampanhas({ filtros, anunciantes, estabelecimentos, onAlterar, onLimpar }) {
  const mudar = campo => evento => onAlterar({ ...filtros, [campo]: evento.target.value });
  return (
    <div className="filtros" role="search">
      <Campo rotulo="Pesquisar">
        <input type="search" value={filtros.busca} onChange={mudar("busca")} maxLength={80} placeholder="Campanha ou anunciante" />
      </Campo>
      <Campo rotulo="Status">
        <select value={filtros.status} onChange={mudar("status")}>
          <option value="">Todos</option>
          <option value="ativa">Ativa</option>
          <option value="futura">Futura</option>
          <option value="encerrada">Encerrada</option>
        </select>
      </Campo>
      <Campo rotulo="Anunciante">
        <select value={filtros.anuncianteId} onChange={mudar("anuncianteId")}>
          <option value="">Todos</option>
          {anunciantes.map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}
        </select>
      </Campo>
      <Campo rotulo="Estabelecimento">
        <select value={filtros.estabelecimentoId} onChange={mudar("estabelecimentoId")}>
          <option value="">Todos</option>
          {estabelecimentos.map(e => <option key={e.id} value={e.id}>{e.nome}</option>)}
        </select>
      </Campo>
      <button type="button" className="botao botao--secundario" onClick={onLimpar}>Limpar filtros</button>
    </div>
  );
}

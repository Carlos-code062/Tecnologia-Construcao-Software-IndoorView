// Componentes de estado reutilizados em todas as páginas: carregando, erro e lista vazia.

export function Carregando({ texto = "Carregando..." }) {
  return <p className="mensagem carregando" role="status">{texto}</p>;
}

export function MensagemErro({ erro, onTentarNovamente }) {
  return (
    <div className="mensagem erro" role="alert">
      <p>{erro?.message ?? "Ocorreu um erro inesperado."}</p>
      {onTentarNovamente && (
        <button type="button" className="botao" onClick={onTentarNovamente}>Tentar novamente</button>
      )}
    </div>
  );
}

export function ListaVazia({ children }) {
  return <p className="mensagem vazio">{children}</p>;
}

// Mostra carregamento ou erro de uma lista do estado global; quando está pronta, mostra o conteúdo.
export function ConteudoDaLista({ dados, onTentarNovamente, textoCarregando, children }) {
  if (dados.situacao === "erro") return <MensagemErro erro={dados.erro} onTentarNovamente={onTentarNovamente} />;
  if (dados.situacao !== "pronto") return <Carregando texto={textoCarregando} />;
  return children;
}

import { useEffect, useRef } from "react";

/*
 * Janela de confirmação reutilizada para excluir campanhas e anunciantes.
 * O componente pai controla se ela está aberta (prop "aberta") e recebe a resposta pelos
 * callbacks onConfirmar e onCancelar: é a comunicação de filho para pai.
 */
export function ConfirmarExclusao({ aberta, titulo, children, ocupado, onConfirmar, onCancelar }) {
  const janela = useRef(null);

  useEffect(() => {
    const dialogo = janela.current;
    if (!dialogo) return;
    if (aberta && !dialogo.open) {
      if (typeof dialogo.showModal === "function") dialogo.showModal();
      else dialogo.setAttribute("open", "");
    } else if (!aberta && dialogo.open) {
      if (typeof dialogo.close === "function") dialogo.close();
      else dialogo.removeAttribute("open");
    }
  }, [aberta]);

  return (
    <dialog
      ref={janela}
      aria-labelledby="titulo-confirmacao"
      onCancel={evento => { evento.preventDefault(); if (!ocupado) onCancelar(); }}
    >
      <h2 id="titulo-confirmacao">{titulo}</h2>
      <div>{children}</div>
      <div className="acoes">
        <button type="button" className="botao botao--perigo" onClick={onConfirmar} disabled={ocupado}>
          {ocupado ? "Excluindo..." : "Excluir"}
        </button>
        <button type="button" className="botao botao--secundario" onClick={onCancelar} disabled={ocupado}>
          Cancelar
        </button>
      </div>
    </dialog>
  );
}

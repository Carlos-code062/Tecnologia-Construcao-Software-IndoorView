import { cloneElement, useId } from "react";

/*
 * Campo de formulário reutilizável: rótulo, controle (input, select ou textarea) e mensagem de erro.
 * Liga o rótulo ao controle (htmlFor/id) e o erro ao controle (aria-describedby), para leitores de tela.
 */
export function Campo({ rotulo, erro, opcional = false, largo = false, children }) {
  const id = useId();
  const idErro = id + "-erro";
  const controle = cloneElement(children, {
    id,
    "aria-invalid": erro ? "true" : undefined,
    "aria-describedby": erro ? idErro : undefined
  });
  return (
    <div className={"campo" + (largo ? " campo--largo" : "")}>
      <label htmlFor={id}>
        {rotulo} {opcional && <span className="opcional">(opcional)</span>}
      </label>
      {controle}
      {erro && <span id={idErro} className="erro-campo">{erro}</span>}
    </div>
  );
}

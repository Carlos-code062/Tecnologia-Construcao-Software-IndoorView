import { Campo } from "./Campo.jsx";
import { MensagemErro } from "./Estados.jsx";
import { useFormulario } from "./useFormulario.js";
import { validarAnunciante } from "../dominio/regras.js";

/*
 * Formulário reutilizado para cadastrar e editar anunciantes.
 * A página usa a prop "key" com o id do anunciante: trocar de anunciante cria um formulário novo,
 * já preenchido com os dados dele.
 */
export function FormularioAnunciante({ anunciante, onEnviar, onCancelar }) {
  const editando = Boolean(anunciante);
  const { valores, setValores, erros, erroGeral, enviando, alterar, aoEnviar, formulario } = useFormulario({
    inicial: {
      nome: anunciante?.nome ?? "",
      telefone: anunciante?.telefone ?? "",
      email: anunciante?.email ?? ""
    },
    validar: validarAnunciante,
    enviar: async valores => {
      await onEnviar({ nome: valores.nome.trim(), telefone: valores.telefone.trim(), email: valores.email.trim() });
      if (!editando) setValores({ nome: "", telefone: "", email: "" });
    }
  });

  return (
    <form ref={formulario} className="formulario" onSubmit={aoEnviar} noValidate aria-busy={enviando}
      aria-label={editando ? "Editar anunciante" : "Novo anunciante"}>
      <h3>{editando ? "Editar anunciante" : "Novo anunciante"}</h3>

      <Campo rotulo="Nome do anunciante" erro={erros.nome}>
        <input name="nome" value={valores.nome} onChange={alterar} maxLength={80} disabled={enviando} />
      </Campo>
      <Campo rotulo="Telefone" erro={erros.telefone} opcional>
        <input type="tel" name="telefone" value={valores.telefone} onChange={alterar} placeholder="(62) 99999-9999" disabled={enviando} />
      </Campo>
      <Campo rotulo="E-mail" erro={erros.email} opcional>
        <input type="email" name="email" value={valores.email} onChange={alterar} maxLength={120} disabled={enviando} />
      </Campo>

      {erroGeral && <MensagemErro erro={erroGeral} />}

      <div className="formulario__acoes">
        <button type="submit" className="botao" disabled={enviando}>
          {enviando ? "Salvando..." : editando ? "Salvar alterações" : "Cadastrar anunciante"}
        </button>
        {editando && (
          <button type="button" className="botao botao--secundario" onClick={onCancelar} disabled={enviando}>
            Cancelar edição
          </button>
        )}
      </div>
    </form>
  );
}

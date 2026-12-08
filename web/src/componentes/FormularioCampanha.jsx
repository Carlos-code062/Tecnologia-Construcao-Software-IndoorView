import { Link } from "react-router";
import { Campo } from "./Campo.jsx";
import { EtiquetaStatus } from "./EtiquetaStatus.jsx";
import { ConteudoDaLista, MensagemErro } from "./Estados.jsx";
import { useFormulario } from "./useFormulario.js";
import { useDados } from "../estado/DadosContext.jsx";
import { calcularStatus, validarCampanha } from "../dominio/regras.js";

const VAZIO = { nome: "", anuncianteId: "", descricao: "", inicio: "", fim: "", estabelecimentoId: "" };

// Converte os valores do formulário (sempre texto) para o formato que a API espera.
function paraApi(valores) {
  return {
    nome: valores.nome.trim(),
    anuncianteId: Number(valores.anuncianteId),
    descricao: valores.descricao.trim(),
    inicio: valores.inicio,
    fim: valores.fim,
    estabelecimentoId: Number(valores.estabelecimentoId)
  };
}

/*
 * Formulário reutilizado para criar e para editar campanhas.
 * O pai informa os valores iniciais e o que fazer ao enviar (onEnviar);
 * o formulário cuida da digitação, da validação e dos erros.
 */
export function FormularioCampanha({ campanha, rotuloEnviar, onEnviar, voltarPara }) {
  const { anunciantes, estabelecimentos, carregar } = useDados();
  const inicial = campanha
    ? { ...VAZIO, ...campanha, anuncianteId: String(campanha.anuncianteId), estabelecimentoId: String(campanha.estabelecimentoId) }
    : VAZIO;
  const { valores, erros, erroGeral, enviando, alterar, aoEnviar, formulario } = useFormulario({
    inicial,
    validar: validarCampanha,
    enviar: valores => onEnviar(paraApi(valores))
  });
  const previa = calcularStatus(valores.inicio, valores.fim);

  return (
    <ConteudoDaLista
      dados={anunciantes.situacao === "pronto" ? estabelecimentos : anunciantes}
      onTentarNovamente={() => { carregar("anunciantes"); carregar("estabelecimentos"); }}
      textoCarregando="Carregando anunciantes e estabelecimentos..."
    >
      <form ref={formulario} className="formulario formulario--estreito" onSubmit={aoEnviar} noValidate aria-busy={enviando}>
        <Campo rotulo="Nome da campanha" erro={erros.nome}>
          <input name="nome" value={valores.nome} onChange={alterar} maxLength={80} disabled={enviando} />
        </Campo>

        <Campo rotulo="Anunciante" erro={erros.anuncianteId}>
          <select name="anuncianteId" value={valores.anuncianteId} onChange={alterar} disabled={enviando}>
            <option value="">Selecione</option>
            {anunciantes.lista.map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}
          </select>
        </Campo>

        <Campo rotulo="Descrição" erro={erros.descricao} opcional largo>
          <textarea name="descricao" value={valores.descricao} onChange={alterar} maxLength={500} disabled={enviando} />
        </Campo>

        <Campo rotulo="Data de início" erro={erros.inicio}>
          <input type="date" name="inicio" value={valores.inicio} onChange={alterar} disabled={enviando} />
        </Campo>

        <Campo rotulo="Data de término" erro={erros.fim}>
          <input type="date" name="fim" value={valores.fim} onChange={alterar} disabled={enviando} />
        </Campo>

        <Campo rotulo="Estabelecimento" erro={erros.estabelecimentoId}>
          <select name="estabelecimentoId" value={valores.estabelecimentoId} onChange={alterar} disabled={enviando}>
            <option value="">Selecione</option>
            {estabelecimentos.lista.map(e => <option key={e.id} value={e.id}>{e.nome}</option>)}
          </select>
        </Campo>

        <div className="campo">
          <span>Status pelas datas</span>
          <p className="previa-status" aria-live="polite">
            {previa ? <EtiquetaStatus status={previa} /> : "Informe as datas"}
          </p>
        </div>

        {anunciantes.lista.length === 0 && (
          <p className="mensagem vazio">
            Nenhum anunciante cadastrado. <Link to="/anunciantes">Cadastre um anunciante</Link> antes de criar a campanha.
          </p>
        )}
        {erroGeral && <MensagemErro erro={erroGeral} />}

        <div className="formulario__acoes">
          <button type="submit" className="botao" disabled={enviando}>
            {enviando ? "Salvando..." : rotuloEnviar}
          </button>
          <Link className="botao botao--secundario" to={voltarPara}>Cancelar</Link>
        </div>
      </form>
    </ConteudoDaLista>
  );
}

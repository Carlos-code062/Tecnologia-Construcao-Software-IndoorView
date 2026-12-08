import { useMemo, useState } from "react";
import { Link } from "react-router";
import { useDados } from "../estado/DadosContext.jsx";
import { useNotificacoes } from "../estado/NotificacoesContext.jsx";
import { Campo } from "../componentes/Campo.jsx";
import { ConfirmarExclusao } from "../componentes/ConfirmarExclusao.jsx";
import { ConteudoDaLista, ListaVazia, MensagemErro } from "../componentes/Estados.jsx";
import { FormularioAnunciante } from "../componentes/FormularioAnunciante.jsx";
import { normalizar } from "../dominio/regras.js";

// CRUD de anunciantes em uma única página: lista, formulário (novo ou edição) e exclusão.
export function Anunciantes() {
  const { anunciantes, carregar, criarAnunciante, atualizarAnunciante, excluirAnunciante } = useDados();
  const { notificar } = useNotificacoes();
  const [busca, setBusca] = useState("");
  const [editando, setEditando] = useState(null);
  const [excluindo, setExcluindo] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [erroExclusao, setErroExclusao] = useState(null);

  const filtrados = useMemo(() => {
    const termo = normalizar(busca);
    return anunciantes.lista
      .filter(a => !termo || normalizar(a.nome + " " + a.email).includes(termo))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }, [anunciantes.lista, busca]);

  async function salvar(dados) {
    if (editando) {
      const atualizado = await atualizarAnunciante(editando.id, dados);
      notificar("Anunciante \"" + atualizado.nome + "\" atualizado.");
      setEditando(null);
    } else {
      const criado = await criarAnunciante(dados);
      notificar("Anunciante \"" + criado.nome + "\" cadastrado.");
    }
  }

  async function confirmarExclusao() {
    setOcupado(true);
    setErroExclusao(null);
    try {
      await excluirAnunciante(excluindo.id);
      notificar("Anunciante \"" + excluindo.nome + "\" excluído.");
      if (editando?.id === excluindo.id) setEditando(null);
    } catch (erro) {
      // Ex.: 409 VINCULO — o anunciante ainda tem campanhas.
      setErroExclusao(erro);
    } finally {
      setOcupado(false);
      setExcluindo(null);
    }
  }

  return (
    <section aria-labelledby="titulo-anunciantes">
      <h2 id="titulo-anunciantes">Anunciantes</h2>
      <div className="layout-anunciantes">
        <div>
          <div className="filtros">
            <Campo rotulo="Pesquisar anunciante">
              <input type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Nome ou e-mail" />
            </Campo>
          </div>
          {erroExclusao && <MensagemErro erro={erroExclusao} />}
          <ConteudoDaLista dados={anunciantes} onTentarNovamente={() => carregar("anunciantes")} textoCarregando="Carregando anunciantes...">
            {filtrados.length ? (
              <div className="grade grade--2">
                {filtrados.map(a => (
                  <article key={a.id} className="cartao">
                    <h3>{a.nome}</h3>
                    <p>{a.telefone || "Sem telefone"}</p>
                    <p>{a.email || "Sem e-mail"}</p>
                    <p>
                      <Link to={"/campanhas?anuncianteId=" + a.id}>
                        {a.totalCampanhas === 1 ? "1 campanha" : a.totalCampanhas + " campanhas"}
                      </Link>
                    </p>
                    <div className="acoes">
                      <button type="button" className="botao" onClick={() => setEditando(a)} aria-label={"Editar " + a.nome}>
                        Editar
                      </button>
                      <button type="button" className="botao botao--perigo" onClick={() => setExcluindo(a)} aria-label={"Excluir " + a.nome}>
                        Excluir
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <ListaVazia>{anunciantes.lista.length ? "Nenhum anunciante corresponde à pesquisa." : "Nenhum anunciante cadastrado."}</ListaVazia>
            )}
          </ConteudoDaLista>
        </div>

        {/* key: trocar o anunciante em edição recria o formulário com os dados dele. */}
        <FormularioAnunciante
          key={editando?.id ?? "novo"}
          anunciante={editando}
          onEnviar={salvar}
          onCancelar={() => setEditando(null)}
        />
      </div>

      <ConfirmarExclusao
        aberta={Boolean(excluindo)}
        titulo="Excluir anunciante?"
        ocupado={ocupado}
        onConfirmar={confirmarExclusao}
        onCancelar={() => setExcluindo(null)}
      >
        <p>O anunciante "{excluindo?.nome}" será removido. Anunciantes com campanhas não podem ser excluídos.</p>
      </ConfirmarExclusao>
    </section>
  );
}

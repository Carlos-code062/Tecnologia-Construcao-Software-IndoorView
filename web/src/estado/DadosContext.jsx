import { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from "react";
import { api } from "../servicos/api.js";

/*
 * Estado global da aplicação: listas de campanhas, anunciantes e estabelecimentos.
 * - useReducer guarda o estado e só o redutor pode alterá-lo, por meio de ações.
 * - Context entrega o estado e as operações a qualquer componente, sem repassar props por vários níveis.
 * - Depois de cada operação de CRUD na API, o redutor atualiza a lista, e todas as telas que
 *   usam os dados são redesenhadas pelo React sem recarregar a página.
 */

const RECURSOS = ["campanhas", "anunciantes", "estabelecimentos"];
const vazio = { lista: [], situacao: "ocioso", erro: null };
export const estadoInicial = Object.fromEntries(RECURSOS.map(recurso => [recurso, vazio]));

export function redutor(estado, acao) {
  const atual = estado[acao.recurso];
  switch (acao.tipo) {
    case "carregando":
      return { ...estado, [acao.recurso]: { ...atual, situacao: "carregando", erro: null } };
    case "carregado":
      return { ...estado, [acao.recurso]: { lista: acao.lista, situacao: "pronto", erro: null } };
    case "falhou":
      return { ...estado, [acao.recurso]: { ...atual, situacao: "erro", erro: acao.erro } };
    case "adicionado":
      return { ...estado, [acao.recurso]: { ...atual, lista: [...atual.lista, acao.item] } };
    case "substituido":
      return { ...estado, [acao.recurso]: { ...atual, lista: atual.lista.map(item => item.id === acao.item.id ? acao.item : item) } };
    case "removido":
      return { ...estado, [acao.recurso]: { ...atual, lista: atual.lista.filter(item => item.id !== acao.id) } };
    default:
      throw new Error("Ação desconhecida: " + acao.tipo);
  }
}

const DadosContext = createContext(null);

export function DadosProvider({ children }) {
  const [estado, despachar] = useReducer(redutor, estadoInicial);

  // Consulta uma lista na API, mostrando o estado de carregamento.
  const carregar = useCallback(async recurso => {
    despachar({ tipo: "carregando", recurso });
    try {
      despachar({ tipo: "carregado", recurso, lista: await api[recurso].listar() });
    } catch (erro) {
      despachar({ tipo: "falhou", recurso, erro });
    }
  }, []);

  // Atualiza uma lista sem mostrar carregamento (ex.: totais de campanhas após um CRUD).
  const atualizarSemAviso = useCallback(async recurso => {
    try {
      despachar({ tipo: "carregado", recurso, lista: await api[recurso].listar() });
    } catch {
      // Mantém a lista atual; a próxima consulta tenta de novo.
    }
  }, []);

  useEffect(() => {
    RECURSOS.forEach(carregar);
  }, [carregar]);

  // Operações de CRUD: chamam a API e, se der certo, atualizam o estado.
  const operacoes = useMemo(() => {
    const totais = () => { atualizarSemAviso("anunciantes"); atualizarSemAviso("estabelecimentos"); };
    return {
      carregar,
      async criarCampanha(dados) {
        const criada = await api.campanhas.criar(dados);
        despachar({ tipo: "adicionado", recurso: "campanhas", item: criada });
        totais();
        return criada;
      },
      async atualizarCampanha(id, dados) {
        const atualizada = await api.campanhas.atualizar(id, dados);
        despachar({ tipo: "substituido", recurso: "campanhas", item: atualizada });
        totais();
        return atualizada;
      },
      async excluirCampanha(id) {
        await api.campanhas.excluir(id);
        despachar({ tipo: "removido", recurso: "campanhas", id });
        totais();
      },
      async criarAnunciante(dados) {
        const criado = await api.anunciantes.criar(dados);
        despachar({ tipo: "adicionado", recurso: "anunciantes", item: criado });
        return criado;
      },
      async atualizarAnunciante(id, dados) {
        const atualizado = await api.anunciantes.atualizar(id, dados);
        despachar({ tipo: "substituido", recurso: "anunciantes", item: atualizado });
        // O nome do anunciante aparece nas campanhas: consulta a lista de novo.
        atualizarSemAviso("campanhas");
        return atualizado;
      },
      async excluirAnunciante(id) {
        await api.anunciantes.excluir(id);
        despachar({ tipo: "removido", recurso: "anunciantes", id });
      }
    };
  }, [carregar, atualizarSemAviso]);

  const valor = useMemo(() => ({ ...estado, ...operacoes }), [estado, operacoes]);
  return <DadosContext.Provider value={valor}>{children}</DadosContext.Provider>;
}

export function useDados() {
  const contexto = useContext(DadosContext);
  if (!contexto) throw new Error("useDados deve ser usado dentro de <DadosProvider>.");
  return contexto;
}

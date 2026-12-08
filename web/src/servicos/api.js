// Comunicação com a API própria (Etapa 07). Nenhum componente usa fetch diretamente:
// todos passam por este módulo, que trata tempo limite, falhas de rede e o formato de erro da API.

const BASE = import.meta.env.VITE_API_URL ?? "";
const TEMPO_LIMITE_MS = 8000;

// Erro com o mesmo formato que a API usa: { erro: { codigo, mensagem, detalhes } }.
export class ErroApi extends Error {
  constructor(status, codigo, mensagem, detalhes = []) {
    super(mensagem);
    this.status = status;
    this.codigo = codigo;
    this.detalhes = detalhes;
  }

  // Erros por campo (422) no formato { campo: mensagem }, para mostrar no formulário.
  get errosPorCampo() {
    return Object.fromEntries(this.detalhes.filter(d => d.campo).map(d => [d.campo, d.mensagem]));
  }
}

async function requisitar(metodo, caminho, corpo) {
  const controle = new AbortController();
  const temporizador = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);
  let resposta;
  try {
    resposta = await fetch(BASE + caminho, {
      method: metodo,
      headers: corpo === undefined ? {} : { "Content-Type": "application/json" },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      signal: controle.signal
    });
  } catch (erro) {
    if (erro.name === "AbortError") {
      throw new ErroApi(0, "TEMPO_ESGOTADO", "A API demorou demais para responder. Tente novamente.");
    }
    throw new ErroApi(0, "SEM_CONEXAO",
      "Não foi possível conectar à API. Verifique se ela está em execução (npm start na pasta api).");
  } finally {
    clearTimeout(temporizador);
  }

  if (resposta.status === 204) return null;
  let dados = null;
  try {
    dados = await resposta.json();
  } catch {
    if (resposta.ok) throw new ErroApi(resposta.status, "RESPOSTA_INVALIDA", "A API enviou uma resposta inválida.");
  }
  if (!resposta.ok) {
    const erro = dados?.erro;
    throw new ErroApi(resposta.status, erro?.codigo ?? "ERRO_HTTP",
      erro?.mensagem ?? "A API respondeu com erro " + resposta.status + ".", erro?.detalhes ?? []);
  }
  return dados;
}

function recurso(caminho) {
  return {
    listar: (parametros = {}) => {
      const consulta = new URLSearchParams(Object.entries(parametros).filter(([, valor]) => valor !== "" && valor != null));
      const texto = consulta.toString();
      return requisitar("GET", caminho + (texto ? "?" + texto : ""));
    },
    buscar: id => requisitar("GET", caminho + "/" + encodeURIComponent(id)),
    criar: dados => requisitar("POST", caminho, dados),
    atualizar: (id, dados) => requisitar("PUT", caminho + "/" + encodeURIComponent(id), dados),
    excluir: id => requisitar("DELETE", caminho + "/" + encodeURIComponent(id))
  };
}

export const api = {
  campanhas: recurso("/api/campanhas"),
  anunciantes: recurso("/api/anunciantes"),
  estabelecimentos: recurso("/api/estabelecimentos")
};

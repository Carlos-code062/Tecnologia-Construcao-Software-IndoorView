// Regras de negócio da campanha no servidor.
// São as mesmas regras do front-end (src/js/dominio.js), aplicadas também na API,
// porque o servidor não pode confiar apenas na validação feita no navegador.
import { validarTextoObrigatorio } from "./entrada.js";

export const STATUS = ["ativa", "futura", "encerrada"];

export const REGRAS_CAMPANHA = {
  textos: ["nome", "descricao", "inicio", "fim"],
  inteiros: ["anuncianteId", "estabelecimentoId"],
  somenteLeitura: ["status", "anuncianteNome", "estabelecimentoNome", "criadoEm", "atualizadoEm"],
  substituidos: {
    anunciante: "Desde a Etapa 07, informe anuncianteId: o id de um anunciante cadastrado.",
    estabelecimento: "Desde a Etapa 07, informe estabelecimentoId: o id de um estabelecimento cadastrado."
  }
};

export const CAMPOS_CAMPANHA = ["nome", "anuncianteId", "descricao", "inicio", "fim", "estabelecimentoId"];

export function dataValida(valor) {
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor) || valor.startsWith("0000")) return false;
  const data = new Date(valor + "T00:00:00Z");
  return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === valor;
}

export function hojeLocal(agora = new Date()) {
  return [agora.getFullYear(), String(agora.getMonth() + 1).padStart(2, "0"),
    String(agora.getDate()).padStart(2, "0")].join("-");
}

// Futura antes do início; Ativa do início até o fim do último dia; Encerrada depois.
export function calcularStatus(campanha, hoje = hojeLocal()) {
  if (hoje < campanha.inicio) return "futura";
  if (hoje > campanha.fim) return "encerrada";
  return "ativa";
}

// Campanha com todos os campos editáveis (POST, PUT e PATCH depois de juntar com os dados atuais).
export function campanhaCompleta(valores) {
  return {
    nome: valores.nome,
    anuncianteId: valores.anuncianteId,
    descricao: valores.descricao ?? "",
    inicio: valores.inicio,
    fim: valores.fim,
    estabelecimentoId: valores.estabelecimentoId
  };
}

// Regras de campo. A existência do anunciante e do estabelecimento é conferida no banco.
export function validarCampanha(campanha) {
  const detalhes = [];
  validarTextoObrigatorio(campanha, "nome", "O nome", detalhes);
  if (campanha.anuncianteId === undefined || campanha.anuncianteId === null) {
    detalhes.push({ campo: "anuncianteId", mensagem: "O anunciante é obrigatório." });
  }
  if (campanha.descricao !== undefined && campanha.descricao.length > 500) {
    detalhes.push({ campo: "descricao", mensagem: "A descrição deve ter no máximo 500 caracteres." });
  }
  const inicioOk = dataValida(campanha.inicio);
  const fimOk = dataValida(campanha.fim);
  if (campanha.inicio === undefined || campanha.inicio === "") detalhes.push({ campo: "inicio", mensagem: "A data de início é obrigatória." });
  else if (!inicioOk) detalhes.push({ campo: "inicio", mensagem: "Informe uma data real no formato AAAA-MM-DD." });
  if (campanha.fim === undefined || campanha.fim === "") detalhes.push({ campo: "fim", mensagem: "A data de término é obrigatória." });
  else if (!fimOk) detalhes.push({ campo: "fim", mensagem: "Informe uma data real no formato AAAA-MM-DD." });
  if (inicioOk && fimOk && campanha.fim < campanha.inicio) {
    detalhes.push({ campo: "fim", mensagem: "O término não pode ser anterior ao início." });
  }
  if (campanha.estabelecimentoId === undefined || campanha.estabelecimentoId === null) {
    detalhes.push({ campo: "estabelecimentoId", mensagem: "O estabelecimento é obrigatório." });
  }
  return detalhes;
}

// Representação enviada ao cliente: dados gravados + status calculado pela data de hoje.
export function apresentarCampanha(campanha, hoje = hojeLocal()) {
  return { ...campanha, status: calcularStatus(campanha, hoje) };
}

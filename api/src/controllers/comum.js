// Funções usadas por todos os controladores.
import { ErroApi } from "../erros.js";
import { lerEntrada, lerId } from "../dominio/entrada.js";

// Exige corpo JSON nas operações de escrita.
export function exigirJson(req) {
  const tamanho = req.get("content-length");
  const semCorpo = !req.get("transfer-encoding") && (tamanho === undefined || Number(tamanho) === 0);
  if (semCorpo) throw new ErroApi(400, "CORPO_AUSENTE", "Envie os dados no corpo da requisição, em JSON.");
  if (!req.is("application/json")) {
    throw new ErroApi(415, "TIPO_NAO_SUPORTADO", "Envie o corpo em JSON com o cabeçalho Content-Type: application/json.");
  }
}

// Lê o :id da URL. Os ids são números inteiros gerados pelo banco.
export function idDaRota(req) {
  const id = lerId(req.params.id);
  if (id === null) throw new ErroApi(400, "ID_INVALIDO", "O id da URL deve ser um número inteiro positivo.");
  return id;
}

// Lê o corpo. Corpo que não é objeto gera 400; erros de campo geram 422.
export function lerCorpo(req, regras, id = null) {
  const { valores, detalhes } = lerEntrada(req.body, regras, id);
  if (detalhes.some(item => item.campo === "corpo")) throw new ErroApi(400, "CORPO_INVALIDO", detalhes[0].mensagem);
  falharSeInvalido(detalhes);
  return valores;
}

export function falharSeInvalido(detalhes) {
  if (detalhes.length) throw new ErroApi(422, "VALIDACAO", "Existem campos inválidos.", detalhes);
}

// PATCH precisa alterar pelo menos um campo.
export function exigirAlgumCampo(valores, campos) {
  if (!Object.keys(valores).length) {
    throw new ErroApi(422, "VALIDACAO", "Envie ao menos um campo para alterar.", [
      { campo: "corpo", mensagem: "Campos aceitos: " + campos.join(", ") + "." }
    ]);
  }
}

// Parâmetros de consulta (?busca=, ?anuncianteId=...). Erros são acumulados em detalhes.
export function lerBusca(valor, detalhes) {
  if (valor === undefined) return "";
  if (typeof valor !== "string" || valor.length > 80) {
    detalhes.push({ campo: "busca", mensagem: "Informe um único texto de até 80 caracteres." });
    return "";
  }
  return valor;
}

export function lerFiltroId(valor, campo, detalhes) {
  if (valor === undefined) return null;
  const id = typeof valor === "string" ? lerId(valor) : null;
  if (id === null) detalhes.push({ campo, mensagem: "Informe um único id numérico (inteiro positivo)." });
  return id;
}

export function falharSeParametroInvalido(detalhes) {
  if (detalhes.length) throw new ErroApi(400, "PARAMETRO_INVALIDO", "Parâmetros de consulta inválidos.", detalhes);
}

// Mantém apenas os campos editáveis de um registro lido do banco.
export function somente(campos, registro) {
  return Object.fromEntries(campos.map(campo => [campo, registro[campo]]));
}

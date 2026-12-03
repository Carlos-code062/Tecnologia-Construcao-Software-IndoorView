import { ErroApi } from "../erros.js";

// Responde 405 com o cabeçalho Allow quando o método não existe para a rota.
export function metodoNaoPermitido(permitidos) {
  return (req, res) => {
    res.set("Allow", permitidos);
    throw new ErroApi(405, "METODO_NAO_PERMITIDO", "Método " + req.method + " não permitido. Use: " + permitidos + ".");
  };
}

export const COLECAO = "GET, HEAD, POST, OPTIONS";
export const ITEM = "GET, HEAD, PUT, PATCH, DELETE, OPTIONS";
export const SOMENTE_LEITURA = "GET, HEAD, OPTIONS";

import { ErroApi } from "../erros.js";
import { idDaRota } from "./comum.js";

export function criarControladorEstabelecimentos({ estabelecimentos }) {
  return {
    // GET /api/estabelecimentos
    async listar(req, res) {
      res.status(200).json(await estabelecimentos.listar());
    },

    // GET /api/estabelecimentos/:id
    async buscar(req, res) {
      const id = idDaRota(req);
      const estabelecimento = await estabelecimentos.buscar(id);
      if (!estabelecimento) throw new ErroApi(404, "NAO_ENCONTRADO", "Estabelecimento com id " + id + " não encontrado.");
      res.status(200).json(estabelecimento);
    }
  };
}

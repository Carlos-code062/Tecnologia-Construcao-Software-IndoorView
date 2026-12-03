import { protegido } from "../banco/erros-banco.js";

const SELECAO = `
  SELECT e.id, e.nome, e.endereco,
         (SELECT count(*) FROM campanhas c WHERE c.estabelecimento_id = e.id) AS totalCampanhas
    FROM estabelecimentos e`;

const linha = registro => (registro ? { ...registro } : null);

// Repositório de estabelecimentos (somente consulta nesta etapa).
export function criarRepositorioEstabelecimentos(db) {
  const sql = {
    listar: db.prepare(SELECAO + " ORDER BY e.nome COLLATE NOCASE"),
    buscar: db.prepare(SELECAO + " WHERE e.id = $id")
  };

  return {
    async listar() {
      return protegido(() => sql.listar.all().map(linha));
    },

    async buscar(id) {
      return protegido(() => linha(sql.buscar.get({ $id: id })));
    }
  };
}

import { protegido } from "../banco/erros-banco.js";

// Colunas do banco (snake_case) convertidas para os nomes usados na API (camelCase).
const SELECAO = `
  SELECT a.id, a.nome, a.telefone, a.email,
         (SELECT count(*) FROM campanhas c WHERE c.anunciante_id = a.id) AS totalCampanhas,
         a.criado_em AS criadoEm, a.atualizado_em AS atualizadoEm
    FROM anunciantes a`;

const RESTRICOES = {
  unico: "Já existe um anunciante com esse nome.",
  chaveEstrangeira: ["vinculo", "O anunciante possui campanhas vinculadas. Exclua ou altere essas campanhas antes de excluí-lo."]
};

const linha = registro => (registro ? { ...registro } : null);

/**
 * Repositório de anunciantes (SQLite).
 * Os métodos são assíncronos para que os controladores não dependam do tipo de banco:
 * um banco acessado pela rede poderia substituir este módulo sem mudar a API.
 */
export function criarRepositorioAnunciantes(db) {
  const sql = {
    listar: db.prepare(SELECAO + " ORDER BY a.nome COLLATE NOCASE"),
    buscar: db.prepare(SELECAO + " WHERE a.id = $id"),
    inserir: db.prepare(
      "INSERT INTO anunciantes (nome, telefone, email, criado_em, atualizado_em) " +
      "VALUES ($nome, $telefone, $email, $agora, $agora)"),
    atualizar: db.prepare(
      "UPDATE anunciantes SET nome = $nome, telefone = $telefone, email = $email, atualizado_em = $agora " +
      "WHERE id = $id"),
    excluir: db.prepare("DELETE FROM anunciantes WHERE id = $id")
  };
  const buscar = id => linha(sql.buscar.get({ $id: id }));

  return {
    async listar() {
      return protegido(() => sql.listar.all().map(linha));
    },

    async buscar(id) {
      return protegido(() => buscar(id));
    },

    async criar(dados) {
      return protegido(() => {
        const { lastInsertRowid } = sql.inserir.run({
          $nome: dados.nome, $telefone: dados.telefone, $email: dados.email, $agora: new Date().toISOString()
        });
        return buscar(Number(lastInsertRowid));
      }, RESTRICOES);
    },

    // Grava todos os campos editáveis; retorna null se o id não existir.
    async atualizar(id, dados) {
      return protegido(() => {
        const { changes } = sql.atualizar.run({
          $id: id, $nome: dados.nome, $telefone: dados.telefone, $email: dados.email, $agora: new Date().toISOString()
        });
        return changes ? buscar(id) : null;
      }, RESTRICOES);
    },

    // Retorna true se excluiu e false se o id não existir.
    // Com campanhas vinculadas, o banco recusa (ON DELETE RESTRICT) e é lançado um erro de vínculo.
    async excluir(id) {
      return protegido(() => sql.excluir.run({ $id: id }).changes > 0, RESTRICOES);
    }
  };
}

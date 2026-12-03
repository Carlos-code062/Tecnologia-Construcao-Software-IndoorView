import { protegido } from "../banco/erros-banco.js";

// A consulta junta (JOIN) as três tabelas para devolver os nomes do anunciante e do estabelecimento.
const SELECAO = `
  SELECT c.id, c.nome,
         c.anunciante_id AS anuncianteId, a.nome AS anuncianteNome,
         c.descricao, c.inicio, c.fim,
         c.estabelecimento_id AS estabelecimentoId, e.nome AS estabelecimentoNome,
         c.criado_em AS criadoEm, c.atualizado_em AS atualizadoEm
    FROM campanhas c
    JOIN anunciantes a      ON a.id = c.anunciante_id
    JOIN estabelecimentos e ON e.id = c.estabelecimento_id`;

const RESTRICOES = {
  chaveEstrangeira: ["referencia", "O anunciante ou o estabelecimento informado não existe."]
};

const linha = registro => (registro ? { ...registro } : null);

function parametros(dados) {
  return {
    $nome: dados.nome,
    $anuncianteId: dados.anuncianteId,
    $descricao: dados.descricao,
    $inicio: dados.inicio,
    $fim: dados.fim,
    $estabelecimentoId: dados.estabelecimentoId,
    $agora: new Date().toISOString()
  };
}

// Repositório de campanhas (SQLite). Somente este módulo conhece as tabelas e o SQL das campanhas.
export function criarRepositorioCampanhas(db) {
  const sql = {
    listar: db.prepare(SELECAO + `
      WHERE ($anuncianteId IS NULL OR c.anunciante_id = $anuncianteId)
        AND ($estabelecimentoId IS NULL OR c.estabelecimento_id = $estabelecimentoId)
      ORDER BY c.id`),
    buscar: db.prepare(SELECAO + " WHERE c.id = $id"),
    inserir: db.prepare(`
      INSERT INTO campanhas (nome, anunciante_id, descricao, inicio, fim, estabelecimento_id, criado_em, atualizado_em)
      VALUES ($nome, $anuncianteId, $descricao, $inicio, $fim, $estabelecimentoId, $agora, $agora)`),
    atualizar: db.prepare(`
      UPDATE campanhas
         SET nome = $nome, anunciante_id = $anuncianteId, descricao = $descricao, inicio = $inicio,
             fim = $fim, estabelecimento_id = $estabelecimentoId, atualizado_em = $agora
       WHERE id = $id`),
    excluir: db.prepare("DELETE FROM campanhas WHERE id = $id")
  };
  const buscar = id => linha(sql.buscar.get({ $id: id }));

  return {
    // filtros: { anuncianteId, estabelecimentoId } — null significa "sem filtro".
    async listar({ anuncianteId = null, estabelecimentoId = null } = {}) {
      return protegido(() => sql.listar.all({ $anuncianteId: anuncianteId, $estabelecimentoId: estabelecimentoId }).map(linha));
    },

    async buscar(id) {
      return protegido(() => buscar(id));
    },

    async criar(dados) {
      return protegido(() => {
        const { lastInsertRowid } = sql.inserir.run(parametros(dados));
        return buscar(Number(lastInsertRowid));
      }, RESTRICOES);
    },

    // Grava todos os campos editáveis; retorna null se o id não existir.
    async atualizar(id, dados) {
      return protegido(() => {
        const { changes } = sql.atualizar.run({ ...parametros(dados), $id: id });
        return changes ? buscar(id) : null;
      }, RESTRICOES);
    },

    // Retorna true se excluiu e false se o id não existir.
    async excluir(id) {
      return protegido(() => sql.excluir.run({ $id: id }).changes > 0);
    }
  };
}

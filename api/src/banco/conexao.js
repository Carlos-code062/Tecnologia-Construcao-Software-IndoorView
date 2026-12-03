import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ErroPersistencia } from "../erros.js";
import { traduzirErroBanco, emTransacao } from "./erros-banco.js";

const aqui = dirname(fileURLToPath(import.meta.url));
export const BANCO_PADRAO = resolve(aqui, "../../dados/indoorview.db");
const ARQUIVO_ESQUEMA = resolve(aqui, "esquema.sql");
const ARQUIVO_DADOS_INICIAIS = resolve(aqui, "../../dados/dados-iniciais.json");
export const VERSAO_ESQUEMA = 1;

/**
 * Abre (ou cria) o banco SQLite.
 * - Ativa as chaves estrangeiras, que o SQLite deixa desligadas por padrão.
 * - Na primeira execução cria as tabelas (esquema.sql) e insere os dados iniciais.
 * - Use ":memory:" para um banco temporário (testes).
 */
export function abrirBanco(caminho = BANCO_PADRAO, { dadosIniciais = true } = {}) {
  const emMemoria = caminho === ":memory:";
  let db;
  try {
    if (!emMemoria) mkdirSync(dirname(caminho), { recursive: true });
    db = new DatabaseSync(caminho);
    db.exec("PRAGMA busy_timeout = 5000");
    db.exec("PRAGMA foreign_keys = ON");
    // WAL: leituras não bloqueiam gravações e o arquivo fica protegido contra queda no meio da escrita.
    if (!emMemoria) db.exec("PRAGMA journal_mode = WAL");

    const versao = db.prepare("PRAGMA user_version").get().user_version;
    if (versao > VERSAO_ESQUEMA) {
      throw new ErroPersistencia("falha", "O banco usa o esquema versão " + versao +
        ", mais novo que o suportado por esta API (" + VERSAO_ESQUEMA + ").");
    }
    if (versao < VERSAO_ESQUEMA) {
      emTransacao(db, () => {
        db.exec(readFileSync(ARQUIVO_ESQUEMA, "utf8"));
        if (dadosIniciais && tabelasVazias(db)) {
          inserirDadosIniciais(db, JSON.parse(readFileSync(ARQUIVO_DADOS_INICIAIS, "utf8")));
        }
      });
    }
    return db;
  } catch (erro) {
    try { db?.close(); } catch { /* conexão não chegou a abrir */ }
    throw traduzirErroBanco(erro, {}, "Não foi possível abrir o banco de dados (" + caminho + ")");
  }
}

function tabelasVazias(db) {
  return ["anunciantes", "estabelecimentos", "campanhas"]
    .every(tabela => db.prepare("SELECT count(*) AS total FROM " + tabela).get().total === 0);
}

function inserirDadosIniciais(db, dados) {
  const agora = new Date().toISOString();
  const estabelecimento = db.prepare(
    "INSERT INTO estabelecimentos (id, nome, endereco) VALUES ($id, $nome, $endereco)");
  const anunciante = db.prepare(
    "INSERT INTO anunciantes (id, nome, telefone, email, criado_em, atualizado_em) " +
    "VALUES ($id, $nome, $telefone, $email, $agora, $agora)");
  const campanha = db.prepare(
    "INSERT INTO campanhas (id, nome, anunciante_id, descricao, inicio, fim, estabelecimento_id, criado_em, atualizado_em) " +
    "VALUES ($id, $nome, $anuncianteId, $descricao, $inicio, $fim, $estabelecimentoId, $agora, $agora)");

  for (const e of dados.estabelecimentos) {
    estabelecimento.run({ $id: e.id, $nome: e.nome, $endereco: e.endereco });
  }
  for (const a of dados.anunciantes) {
    anunciante.run({ $id: a.id, $nome: a.nome, $telefone: a.telefone, $email: a.email, $agora: agora });
  }
  for (const c of dados.campanhas) {
    campanha.run({
      $id: c.id, $nome: c.nome, $anuncianteId: c.anuncianteId, $descricao: c.descricao,
      $inicio: c.inicio, $fim: c.fim, $estabelecimentoId: c.estabelecimentoId, $agora: agora
    });
  }
}

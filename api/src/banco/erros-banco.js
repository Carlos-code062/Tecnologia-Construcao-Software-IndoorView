import { ErroPersistencia } from "../erros.js";

// Códigos primários do SQLite (https://www.sqlite.org/rescode.html).
const SQLITE_BUSY = 5;
const SQLITE_LOCKED = 6;
const SQLITE_READONLY = 8;
const SQLITE_IOERR = 10;
const SQLITE_CORRUPT = 11;
const SQLITE_FULL = 13;
const SQLITE_CANTOPEN = 14;
const SQLITE_CONSTRAINT = 19;
const SQLITE_NOTADB = 26;

/**
 * Converte um erro do SQLite em ErroPersistencia.
 * restricoes: mensagens específicas da tabela para violações de UNIQUE e de chave estrangeira.
 *   { unico: "mensagem", chaveEstrangeira: ["tipo", "mensagem"] }
 */
export function traduzirErroBanco(erro, restricoes = {}, contexto = "Falha ao acessar o banco de dados") {
  if (erro instanceof ErroPersistencia) return erro;
  const texto = String(erro?.errstr ?? "") + " " + String(erro?.message ?? "");
  // errcode pode vir estendido (ex.: 2067 = UNIQUE); os 8 bits menores são o código primário.
  const codigo = Number.isInteger(erro?.errcode) ? erro.errcode & 0xff : null;

  if (codigo === SQLITE_CONSTRAINT || /constraint failed/i.test(texto)) {
    if (/UNIQUE/i.test(texto) && restricoes.unico) {
      return new ErroPersistencia("conflito", restricoes.unico, erro);
    }
    if (/FOREIGN KEY/i.test(texto) && restricoes.chaveEstrangeira) {
      const [tipo, mensagem] = restricoes.chaveEstrangeira;
      return new ErroPersistencia(tipo, mensagem, erro);
    }
    return new ErroPersistencia("restricao", "Os dados não respeitam as regras do banco de dados.", erro);
  }
  if (codigo === SQLITE_BUSY || codigo === SQLITE_LOCKED || /database is (locked|busy)/i.test(texto)) {
    return new ErroPersistencia("ocupado", "O banco de dados está ocupado. Tente novamente em instantes.", erro);
  }
  if (codigo === SQLITE_CORRUPT || codigo === SQLITE_NOTADB || /not a database|malformed/i.test(texto)) {
    return new ErroPersistencia("corrompido", contexto + ": o arquivo está danificado ou não é um banco SQLite.", erro);
  }
  if ([SQLITE_READONLY, SQLITE_IOERR, SQLITE_FULL, SQLITE_CANTOPEN].includes(codigo)) {
    return new ErroPersistencia("falha", contexto + ": não foi possível ler ou gravar o arquivo do banco.", erro);
  }
  return new ErroPersistencia("falha", contexto + ".", erro);
}

// Executa uma operação no banco e converte qualquer erro em ErroPersistencia.
export function protegido(operacao, restricoes) {
  try {
    return operacao();
  } catch (erro) {
    throw traduzirErroBanco(erro, restricoes);
  }
}

// Executa várias instruções como uma única transação: ou todas são gravadas, ou nenhuma.
export function emTransacao(db, operacao) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const resultado = operacao();
    db.exec("COMMIT");
    return resultado;
  } catch (erro) {
    try { db.exec("ROLLBACK"); } catch { /* a transação já foi desfeita pelo SQLite */ }
    throw erro;
  }
}

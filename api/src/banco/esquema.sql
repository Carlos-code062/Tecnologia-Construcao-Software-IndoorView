-- Esquema do banco de dados do IndoorView (SQLite) — Etapa 07.
-- A API executa este arquivo automaticamente na primeira inicialização.
-- Também pode ser executado manualmente: sqlite3 dados/indoorview.db < src/banco/esquema.sql

-- Quem contrata a divulgação.
CREATE TABLE IF NOT EXISTS anunciantes (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  nome          TEXT    NOT NULL UNIQUE COLLATE NOCASE CHECK (length(nome) BETWEEN 3 AND 80),
  telefone      TEXT    NOT NULL DEFAULT '',
  email         TEXT    NOT NULL DEFAULT '',
  criado_em     TEXT    NOT NULL,
  atualizado_em TEXT    NOT NULL
);

-- Locais onde as telas estão instaladas.
CREATE TABLE IF NOT EXISTS estabelecimentos (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  nome     TEXT    NOT NULL UNIQUE COLLATE NOCASE CHECK (length(nome) BETWEEN 3 AND 80),
  endereco TEXT    NOT NULL DEFAULT ''
);

-- Cada campanha pertence a um anunciante e é exibida em um estabelecimento.
-- ON DELETE RESTRICT impede excluir um anunciante ou estabelecimento que ainda tenha campanhas.
CREATE TABLE IF NOT EXISTS campanhas (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  nome               TEXT    NOT NULL CHECK (length(nome) BETWEEN 3 AND 80),
  anunciante_id      INTEGER NOT NULL REFERENCES anunciantes (id) ON DELETE RESTRICT,
  descricao          TEXT    NOT NULL DEFAULT '' CHECK (length(descricao) <= 500),
  inicio             TEXT    NOT NULL CHECK (inicio IS date(inicio)),
  fim                TEXT    NOT NULL CHECK (fim IS date(fim)),
  estabelecimento_id INTEGER NOT NULL REFERENCES estabelecimentos (id) ON DELETE RESTRICT,
  criado_em          TEXT    NOT NULL,
  atualizado_em      TEXT    NOT NULL,
  CHECK (fim >= inicio)
);

-- Índices para as consultas por relacionamento.
CREATE INDEX IF NOT EXISTS idx_campanhas_anunciante      ON campanhas (anunciante_id);
CREATE INDEX IF NOT EXISTS idx_campanhas_estabelecimento ON campanhas (estabelecimento_id);

-- Versão do esquema, usada pela API para saber que o banco já foi criado.
PRAGMA user_version = 1;

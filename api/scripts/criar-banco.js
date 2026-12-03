// Cria o banco de dados com as tabelas e os dados iniciais.
//   npm run banco:criar    cria o banco, se ainda não existir
//   npm run banco:resetar  apaga o banco atual e cria de novo (perde os cadastros)
import { rmSync, existsSync } from "node:fs";
import { abrirBanco, BANCO_PADRAO } from "../src/banco/conexao.js";

const arquivo = process.env.BANCO_ARQUIVO || BANCO_PADRAO;
const resetar = process.argv.includes("--resetar");

if (resetar) {
  for (const sufixo of ["", "-wal", "-shm"]) rmSync(arquivo + sufixo, { force: true });
  console.log("Banco anterior removido.");
} else if (existsSync(arquivo)) {
  console.log("O banco já existe; nada foi apagado.");
}

try {
  const db = abrirBanco(arquivo);
  const contar = tabela => db.prepare("SELECT count(*) AS total FROM " + tabela).get().total;
  console.log("Banco pronto em: " + arquivo);
  console.log("  estabelecimentos: " + contar("estabelecimentos"));
  console.log("  anunciantes:      " + contar("anunciantes"));
  console.log("  campanhas:        " + contar("campanhas"));
  db.close();
} catch (erro) {
  console.error(erro.message);
  process.exit(1);
}

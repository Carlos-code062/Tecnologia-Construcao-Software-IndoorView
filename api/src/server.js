import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { criarApp } from "./app.js";
import { abrirBanco } from "./banco/conexao.js";
import { criarRepositorios } from "./repositorio/index.js";

const PORTA = Number(process.env.PORT) || 3000;
// Interface React compilada (cd web && npm run build). Se ainda não existir, a API funciona sozinha.
const PASTA_WEB = resolve(dirname(fileURLToPath(import.meta.url)), "../../web/dist");

let db;
try {
  // BANCO_ARQUIVO permite usar outro arquivo; sem ele, usa dados/indoorview.db.
  db = abrirBanco(process.env.BANCO_ARQUIVO || undefined);
} catch (erro) {
  console.error(erro.message);
  console.error("A API não foi iniciada. Confira o arquivo do banco ou recrie-o com: npm run banco:resetar");
  process.exit(1);
}

const comInterface = existsSync(join(PASTA_WEB, "index.html"));
const app = criarApp(criarRepositorios(db), { pastaWeb: comInterface ? PASTA_WEB : null });
const servidor = app.listen(PORTA, () => {
  console.log("API do IndoorView em execução: http://localhost:" + PORTA + "/api/campanhas");
  if (comInterface) console.log("Interface React: http://localhost:" + PORTA);
  else console.log("Interface React ainda não compilada (cd web && npm run build). Em desenvolvimento use: cd web && npm run dev");
});

// Ao encerrar (Ctrl+C), termina as requisições e fecha o banco corretamente.
function encerrar() {
  servidor.close(() => {
    db.close();
    process.exit(0);
  });
}
process.on("SIGINT", encerrar);
process.on("SIGTERM", encerrar);

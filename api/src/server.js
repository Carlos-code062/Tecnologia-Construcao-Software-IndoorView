import { criarApp } from "./app.js";
import { abrirBanco } from "./banco/conexao.js";
import { criarRepositorios } from "./repositorio/index.js";

const PORTA = Number(process.env.PORT) || 3000;

let db;
try {
  // BANCO_ARQUIVO permite usar outro arquivo; sem ele, usa dados/indoorview.db.
  db = abrirBanco(process.env.BANCO_ARQUIVO || undefined);
} catch (erro) {
  console.error(erro.message);
  console.error("A API não foi iniciada. Confira o arquivo do banco ou recrie-o com: npm run banco:resetar");
  process.exit(1);
}

const app = criarApp(criarRepositorios(db));
const servidor = app.listen(PORTA, () => {
  console.log("API do IndoorView em execução: http://localhost:" + PORTA + "/api/campanhas");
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

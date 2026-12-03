import { criarRepositorioAnunciantes } from "./anunciantes.repositorio.js";
import { criarRepositorioCampanhas } from "./campanhas.repositorio.js";
import { criarRepositorioEstabelecimentos } from "./estabelecimentos.repositorio.js";

// Ponto único onde a conexão do banco é entregue aos repositórios.
// Rotas e controladores recebem apenas este objeto e nunca acessam o banco diretamente.
export function criarRepositorios(db) {
  return {
    anunciantes: criarRepositorioAnunciantes(db),
    campanhas: criarRepositorioCampanhas(db),
    estabelecimentos: criarRepositorioEstabelecimentos(db)
  };
}

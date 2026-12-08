import express from "express";
import { join } from "node:path";
import { ErroApi, ErroPersistencia, corpoErro } from "./erros.js";
import { criarRotasCampanhas } from "./routes/campanhas.routes.js";
import { criarRotasAnunciantes } from "./routes/anunciantes.routes.js";
import { criarRotasEstabelecimentos } from "./routes/estabelecimentos.routes.js";

// Como cada tipo de erro do banco é informado ao cliente.
const RESPOSTA_PERSISTENCIA = {
  conflito: [409, "CONFLITO"],
  vinculo: [409, "VINCULO"],
  referencia: [422, "REFERENCIA_INVALIDA"],
  restricao: [422, "RESTRICAO_BANCO"],
  ocupado: [503, "BANCO_OCUPADO"],
  corrompido: [500, "BANCO_CORROMPIDO"],
  falha: [500, "ERRO_BANCO"]
};

/**
 * Monta a aplicação sem iniciar o servidor, o que permite testá-la.
 * Recebe os repositórios prontos: a API não importa nada do banco de dados.
 * pastaWeb (opcional): pasta com a interface React compilada (web/dist), servida no mesmo endereço.
 */
export function criarApp(repositorios, { pastaWeb = null } = {}) {
  const app = express();
  app.disable("x-powered-by");

  // CORS: permite que o front-end (Live Server ou GitHub Pages) consuma a API.
  app.use((req, res, next) => {
    res.set("Access-Control-Allow-Origin", "*");
    res.set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
    res.set("Access-Control-Allow-Headers", "Content-Type");
    if (req.method === "OPTIONS") return res.status(204).end();
    next();
  });

  app.use(express.json({ limit: "10kb" }));

  const informacoes = (req, res) => {
    res.json({
      nome: "API do IndoorView",
      versao: "2.1.0",
      recursos: {
        campanhas: "/api/campanhas",
        anunciantes: "/api/anunciantes",
        estabelecimentos: "/api/estabelecimentos"
      },
      documentacao: "docs/etapa-07.md"
    });
  };
  app.get("/api", informacoes);
  if (!pastaWeb) app.get("/", informacoes);

  app.use("/api/campanhas", criarRotasCampanhas(repositorios));
  app.use("/api/anunciantes", criarRotasAnunciantes(repositorios));
  app.use("/api/estabelecimentos", criarRotasEstabelecimentos(repositorios));

  // Interface React (Etapa 08): arquivos estáticos e, para as rotas da interface
  // (/campanhas/3, /anunciantes...), o index.html, pois quem resolve essas rotas é o React Router.
  if (pastaWeb) {
    app.use(express.static(pastaWeb));
    app.use((req, res, next) => {
      if ((req.method !== "GET" && req.method !== "HEAD") || req.path === "/api" || req.path.startsWith("/api/")) return next();
      res.sendFile(join(pastaWeb, "index.html"));
    });
  }

  // Rota inexistente.
  app.use((req, res, next) => {
    next(new ErroApi(404, "ROTA_NAO_ENCONTRADA", "Rota " + req.method + " " + req.path + " não encontrada."));
  });

  // Tratamento centralizado: todo erro sai no mesmo formato JSON.
  app.use((erro, req, res, next) => {
    if (res.headersSent) return next(erro);
    if (erro instanceof ErroApi) {
      return res.status(erro.status).json(corpoErro(erro.codigo, erro.message, erro.detalhes));
    }
    if (erro instanceof ErroPersistencia) {
      const [status, codigo] = RESPOSTA_PERSISTENCIA[erro.tipo] ?? RESPOSTA_PERSISTENCIA.falha;
      if (status >= 500) console.error("[banco]", erro.message, erro.cause?.message ?? "");
      return res.status(status).json(corpoErro(codigo, erro.message));
    }
    // Erros gerados pelo leitor de JSON do Express.
    if (erro.type === "entity.parse.failed") {
      return res.status(400).json(corpoErro("JSON_INVALIDO", "O corpo enviado não é um JSON válido."));
    }
    if (erro.type === "entity.too.large") {
      return res.status(413).json(corpoErro("CORPO_MUITO_GRANDE", "O corpo da requisição excede o limite de 10 KB."));
    }
    if (erro.type === "encoding.unsupported" || erro.type === "charset.unsupported") {
      return res.status(415).json(corpoErro("TIPO_NAO_SUPORTADO", "Use JSON com codificação UTF-8."));
    }
    console.error(erro);
    res.status(500).json(corpoErro("ERRO_INTERNO", "Erro interno no servidor. Tente novamente."));
  });

  return app;
}

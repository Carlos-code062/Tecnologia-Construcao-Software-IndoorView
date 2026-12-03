import { Router } from "express";
import { criarControladorEstabelecimentos } from "../controllers/estabelecimentos.controller.js";
import { metodoNaoPermitido, SOMENTE_LEITURA } from "./comum.js";

export function criarRotasEstabelecimentos(repositorios) {
  const controlador = criarControladorEstabelecimentos(repositorios);
  const rotas = Router();

  rotas.route("/").get(controlador.listar).all(metodoNaoPermitido(SOMENTE_LEITURA));
  rotas.route("/:id").get(controlador.buscar).all(metodoNaoPermitido(SOMENTE_LEITURA));

  return rotas;
}

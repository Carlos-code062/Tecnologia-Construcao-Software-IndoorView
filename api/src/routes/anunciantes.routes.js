import { Router } from "express";
import { criarControladorAnunciantes } from "../controllers/anunciantes.controller.js";
import { metodoNaoPermitido, COLECAO, ITEM, SOMENTE_LEITURA } from "./comum.js";

export function criarRotasAnunciantes(repositorios) {
  const controlador = criarControladorAnunciantes(repositorios);
  const rotas = Router();

  rotas.route("/")
    .get(controlador.listar)
    .post(controlador.criar)
    .all(metodoNaoPermitido(COLECAO));

  rotas.route("/:id")
    .get(controlador.buscar)
    .put(controlador.substituir)
    .patch(controlador.alterarParcial)
    .delete(controlador.excluir)
    .all(metodoNaoPermitido(ITEM));

  rotas.route("/:id/campanhas")
    .get(controlador.listarCampanhas)
    .all(metodoNaoPermitido(SOMENTE_LEITURA));

  return rotas;
}

import { Router } from "express";
import { criarControladorCampanhas } from "../controllers/campanhas.controller.js";
import { metodoNaoPermitido, COLECAO, ITEM } from "./comum.js";

export function criarRotasCampanhas(repositorios) {
  const controlador = criarControladorCampanhas(repositorios);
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

  return rotas;
}

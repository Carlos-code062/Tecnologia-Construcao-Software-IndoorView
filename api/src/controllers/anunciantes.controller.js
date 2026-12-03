import { ErroApi } from "../erros.js";
import { normalizarTexto } from "../dominio/entrada.js";
import { REGRAS_ANUNCIANTE, CAMPOS_ANUNCIANTE, anuncianteCompleto, validarAnunciante } from "../dominio/anunciante.js";
import { apresentarCampanha, hojeLocal } from "../dominio/campanha.js";
import {
  exigirJson, idDaRota, lerCorpo, falharSeInvalido, exigirAlgumCampo, lerBusca, falharSeParametroInvalido, somente
} from "./comum.js";

function naoEncontrado(id) {
  return new ErroApi(404, "NAO_ENCONTRADO", "Anunciante com id " + id + " não encontrado.");
}

export function criarControladorAnunciantes({ anunciantes, campanhas }) {
  async function buscarOuFalhar(id) {
    const anunciante = await anunciantes.buscar(id);
    if (!anunciante) throw naoEncontrado(id);
    return anunciante;
  }

  async function gravar(id, dados) {
    falharSeInvalido(validarAnunciante(dados));
    const atualizado = await anunciantes.atualizar(id, dados);
    if (!atualizado) throw naoEncontrado(id);
    return atualizado;
  }

  return {
    // GET /api/anunciantes?busca=loja
    async listar(req, res) {
      const detalhes = [];
      const termo = normalizarTexto(lerBusca(req.query.busca, detalhes));
      falharSeParametroInvalido(detalhes);
      const lista = (await anunciantes.listar()).filter(item =>
        !termo || normalizarTexto(item.nome + " " + item.email).includes(termo));
      res.status(200).json(lista);
    },

    // GET /api/anunciantes/:id
    async buscar(req, res) {
      res.status(200).json(await buscarOuFalhar(idDaRota(req)));
    },

    // GET /api/anunciantes/:id/campanhas — campanhas do anunciante (relacionamento 1:N).
    async listarCampanhas(req, res) {
      const id = idDaRota(req);
      await buscarOuFalhar(id);
      const hoje = hojeLocal();
      const lista = await campanhas.listar({ anuncianteId: id });
      res.status(200).json(lista.map(item => apresentarCampanha(item, hoje)));
    },

    // POST /api/anunciantes
    async criar(req, res) {
      exigirJson(req);
      const dados = anuncianteCompleto(lerCorpo(req, REGRAS_ANUNCIANTE));
      falharSeInvalido(validarAnunciante(dados));
      const criado = await anunciantes.criar(dados);
      res.status(201).location("/api/anunciantes/" + criado.id).json(criado);
    },

    // PUT /api/anunciantes/:id
    async substituir(req, res) {
      const id = idDaRota(req);
      exigirJson(req);
      await buscarOuFalhar(id);
      res.status(200).json(await gravar(id, anuncianteCompleto(lerCorpo(req, REGRAS_ANUNCIANTE, id))));
    },

    // PATCH /api/anunciantes/:id
    async alterarParcial(req, res) {
      const id = idDaRota(req);
      exigirJson(req);
      const existente = await buscarOuFalhar(id);
      const valores = lerCorpo(req, REGRAS_ANUNCIANTE, id);
      exigirAlgumCampo(valores, CAMPOS_ANUNCIANTE);
      res.status(200).json(await gravar(id, { ...somente(CAMPOS_ANUNCIANTE, existente), ...valores }));
    },

    // DELETE /api/anunciantes/:id — recusado (409) se houver campanhas vinculadas.
    async excluir(req, res) {
      const id = idDaRota(req);
      if (!await anunciantes.excluir(id)) throw naoEncontrado(id);
      res.status(204).end();
    }
  };
}

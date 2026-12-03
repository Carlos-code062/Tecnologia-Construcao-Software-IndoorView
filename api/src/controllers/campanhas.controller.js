import { ErroApi } from "../erros.js";
import { normalizarTexto } from "../dominio/entrada.js";
import {
  STATUS, REGRAS_CAMPANHA, CAMPOS_CAMPANHA, campanhaCompleta, validarCampanha, apresentarCampanha, calcularStatus, hojeLocal
} from "../dominio/campanha.js";
import {
  exigirJson, idDaRota, lerCorpo, falharSeInvalido, exigirAlgumCampo, lerBusca, lerFiltroId,
  falharSeParametroInvalido, somente
} from "./comum.js";

function naoEncontrada(id) {
  return new ErroApi(404, "NAO_ENCONTRADA", "Campanha com id " + id + " não encontrada.");
}

// O controlador recebe os repositórios prontos: não sabe qual banco está sendo usado.
export function criarControladorCampanhas({ campanhas, anunciantes, estabelecimentos }) {
  // Regras de campo + existência do anunciante e do estabelecimento no banco.
  async function validar(dados) {
    const detalhes = validarCampanha(dados);
    if (Number.isInteger(dados.anuncianteId) && !await anunciantes.buscar(dados.anuncianteId)) {
      detalhes.push({ campo: "anuncianteId", mensagem: "Não existe anunciante com id " + dados.anuncianteId + "." });
    }
    if (Number.isInteger(dados.estabelecimentoId) && !await estabelecimentos.buscar(dados.estabelecimentoId)) {
      detalhes.push({ campo: "estabelecimentoId", mensagem: "Não existe estabelecimento com id " + dados.estabelecimentoId + "." });
    }
    falharSeInvalido(detalhes);
  }

  async function buscarOuFalhar(id) {
    const campanha = await campanhas.buscar(id);
    if (!campanha) throw naoEncontrada(id);
    return campanha;
  }

  async function gravar(id, dados) {
    const atualizada = await campanhas.atualizar(id, dados);
    if (!atualizada) throw naoEncontrada(id);
    return atualizada;
  }

  return {
    // GET /api/campanhas?status=ativa&busca=academia&anuncianteId=1&estabelecimentoId=2
    async listar(req, res) {
      const { status, busca, anuncianteId, estabelecimentoId } = req.query;
      const detalhes = [];
      if (status !== undefined && (typeof status !== "string" || !STATUS.includes(status))) {
        detalhes.push({ campo: "status", mensagem: "Use um destes valores: " + STATUS.join(", ") + "." });
      }
      const termo = normalizarTexto(lerBusca(busca, detalhes));
      const filtros = {
        anuncianteId: lerFiltroId(anuncianteId, "anuncianteId", detalhes),
        estabelecimentoId: lerFiltroId(estabelecimentoId, "estabelecimentoId", detalhes)
      };
      falharSeParametroInvalido(detalhes);

      // Anunciante e estabelecimento são filtrados no SQL. Status depende da data de hoje e
      // a busca ignora acentos; por isso esses dois filtros são aplicados aqui.
      const hoje = hojeLocal();
      const lista = (await campanhas.listar(filtros)).filter(item =>
        (!status || calcularStatus(item, hoje) === status) &&
        (!termo || normalizarTexto(item.nome + " " + item.anuncianteNome).includes(termo))
      );
      res.status(200).json(lista.map(item => apresentarCampanha(item, hoje)));
    },

    // GET /api/campanhas/:id
    async buscar(req, res) {
      res.status(200).json(apresentarCampanha(await buscarOuFalhar(idDaRota(req))));
    },

    // POST /api/campanhas
    async criar(req, res) {
      exigirJson(req);
      const dados = campanhaCompleta(lerCorpo(req, REGRAS_CAMPANHA));
      await validar(dados);
      const criada = await campanhas.criar(dados);
      res.status(201).location("/api/campanhas/" + criada.id).json(apresentarCampanha(criada));
    },

    // PUT /api/campanhas/:id — substitui todos os campos editáveis.
    async substituir(req, res) {
      const id = idDaRota(req);
      exigirJson(req);
      await buscarOuFalhar(id);
      const dados = campanhaCompleta(lerCorpo(req, REGRAS_CAMPANHA, id));
      await validar(dados);
      res.status(200).json(apresentarCampanha(await gravar(id, dados)));
    },

    // PATCH /api/campanhas/:id — altera apenas os campos enviados.
    async alterarParcial(req, res) {
      const id = idDaRota(req);
      exigirJson(req);
      const existente = await buscarOuFalhar(id);
      const valores = lerCorpo(req, REGRAS_CAMPANHA, id);
      exigirAlgumCampo(valores, CAMPOS_CAMPANHA);
      const dados = { ...somente(CAMPOS_CAMPANHA, existente), ...valores };
      await validar(dados);
      res.status(200).json(apresentarCampanha(await gravar(id, dados)));
    },

    // DELETE /api/campanhas/:id
    async excluir(req, res) {
      const id = idDaRota(req);
      if (!await campanhas.excluir(id)) throw naoEncontrada(id);
      res.status(204).end();
    }
  };
}

// API falsa em memória para os testes: responde como a API real (mesmas rotas, códigos e formato de erro).

// Data fixa para o status não depender do dia em que o teste roda.
function statusDe(c) {
  const hoje = "2026-12-07";
  if (hoje < c.inicio) return "futura";
  if (hoje > c.fim) return "encerrada";
  return "ativa";
}

function erro(status, codigo, mensagem, detalhes = []) {
  return { status, corpo: { erro: { codigo, mensagem, detalhes } } };
}

export function criarApiFalsa() {
  const estabelecimentos = [
    { id: 1, nome: "Academia Power Fit", endereco: "", totalCampanhas: 0 },
    { id: 2, nome: "Mercado Central", endereco: "", totalCampanhas: 0 },
    { id: 3, nome: "Shopping Centro", endereco: "", totalCampanhas: 0 }
  ];
  const anunciantes = [
    { id: 1, nome: "Academia Fit", telefone: "(62) 3333-1001", email: "contato@academiafit.example" },
    { id: 2, nome: "Loja Tech", telefone: "", email: "" }
  ];
  let campanhas = [
    { id: 1, nome: "Campanha Academia Fit", anuncianteId: 1, descricao: "Planos da academia.", inicio: "2026-08-25", fim: "2026-09-25", estabelecimentoId: 1, criadoEm: "2026-08-20T12:00:00.000Z", atualizadoEm: "2026-08-20T12:00:00.000Z" },
    { id: 2, nome: "Campanha Loja Tech", anuncianteId: 2, descricao: "", inicio: "2026-12-01", fim: "2027-01-31", estabelecimentoId: 3, criadoEm: "2026-08-21T12:00:00.000Z", atualizadoEm: "2026-08-21T12:00:00.000Z" }
  ];
  let proximo = { campanhas: 3, anunciantes: 3 };
  const chamadas = [];
  const falhas = {}; // ex.: falhas["GET /api/campanhas"] = 1 → a próxima chamada falha por rede

  const apresentarCampanha = c => ({
    ...c,
    anuncianteNome: anunciantes.find(a => a.id === c.anuncianteId)?.nome,
    estabelecimentoNome: estabelecimentos.find(e => e.id === c.estabelecimentoId)?.nome,
    status: statusDe(c)
  });
  const apresentarAnunciante = a => ({ ...a, totalCampanhas: campanhas.filter(c => c.anuncianteId === a.id).length });

  function validarCampanha(d) {
    const detalhes = [];
    if (!d.nome || d.nome.length < 3) detalhes.push({ campo: "nome", mensagem: "O nome deve ter entre 3 e 80 caracteres." });
    if (!anunciantes.some(a => a.id === d.anuncianteId)) detalhes.push({ campo: "anuncianteId", mensagem: "Não existe anunciante com id " + d.anuncianteId + "." });
    if (d.fim < d.inicio) detalhes.push({ campo: "fim", mensagem: "O término não pode ser anterior ao início." });
    return detalhes;
  }

  function responder(metodo, caminho, corpo) {
    const [rota] = caminho.split("?");
    const partes = rota.split("/").filter(Boolean); // ["api", "campanhas", "2"]
    const recurso = partes[1];
    const id = partes[2] ? Number(partes[2]) : null;

    if (recurso === "estabelecimentos" && metodo === "GET") return { status: 200, corpo: estabelecimentos };

    if (recurso === "anunciantes") {
      if (metodo === "GET" && !id) return { status: 200, corpo: anunciantes.map(apresentarAnunciante) };
      if (metodo === "POST") {
        if (anunciantes.some(a => a.nome.toLowerCase() === corpo.nome.toLowerCase())) {
          return erro(409, "CONFLITO", "Já existe um anunciante com esse nome.");
        }
        const novo = { id: proximo.anunciantes++, ...corpo };
        anunciantes.push(novo);
        return { status: 201, corpo: apresentarAnunciante(novo) };
      }
      const atual = anunciantes.find(a => a.id === id);
      if (!atual) return erro(404, "NAO_ENCONTRADO", "Anunciante com id " + id + " não encontrado.");
      if (metodo === "PUT") { Object.assign(atual, corpo); return { status: 200, corpo: apresentarAnunciante(atual) }; }
      if (metodo === "DELETE") {
        if (campanhas.some(c => c.anuncianteId === id)) {
          return erro(409, "VINCULO", "O anunciante possui campanhas vinculadas. Exclua ou altere essas campanhas antes de excluí-lo.");
        }
        anunciantes.splice(anunciantes.indexOf(atual), 1);
        return { status: 204, corpo: null };
      }
    }

    if (recurso === "campanhas") {
      if (metodo === "GET" && !id) return { status: 200, corpo: campanhas.map(apresentarCampanha) };
      if (metodo === "POST") {
        const detalhes = validarCampanha(corpo);
        if (detalhes.length) return erro(422, "VALIDACAO", "Existem campos inválidos.", detalhes);
        const agora = new Date().toISOString();
        const nova = { id: proximo.campanhas++, ...corpo, criadoEm: agora, atualizadoEm: agora };
        campanhas.push(nova);
        return { status: 201, corpo: apresentarCampanha(nova) };
      }
      const atual = campanhas.find(c => c.id === id);
      if (!atual) return erro(404, "NAO_ENCONTRADA", "Campanha com id " + partes[2] + " não encontrada.");
      if (metodo === "GET") return { status: 200, corpo: apresentarCampanha(atual) };
      if (metodo === "PUT") {
        const detalhes = validarCampanha(corpo);
        if (detalhes.length) return erro(422, "VALIDACAO", "Existem campos inválidos.", detalhes);
        Object.assign(atual, corpo, { atualizadoEm: new Date().toISOString() });
        return { status: 200, corpo: apresentarCampanha(atual) };
      }
      if (metodo === "DELETE") {
        campanhas = campanhas.filter(c => c.id !== id);
        return { status: 204, corpo: null };
      }
    }
    return erro(404, "ROTA_NAO_ENCONTRADA", "Rota não encontrada.");
  }

  async function fetchFalso(url, opcoes = {}) {
    const metodo = opcoes.method ?? "GET";
    const caminho = String(url);
    const corpo = opcoes.body ? JSON.parse(opcoes.body) : undefined;
    chamadas.push({ metodo, caminho, corpo });
    const chave = metodo + " " + caminho.split("?")[0];
    if (falhas[chave] > 0) {
      falhas[chave]--;
      throw new TypeError("Failed to fetch");
    }
    const { status, corpo: resposta } = responder(metodo, caminho, corpo);
    return new Response(resposta === null ? null : JSON.stringify(resposta), {
      status,
      headers: { "Content-Type": "application/json" }
    });
  }

  return { fetch: fetchFalso, chamadas, falhas, dados: () => ({ campanhas, anunciantes }) };
}

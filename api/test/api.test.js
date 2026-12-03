// Testes automatizados da API com banco SQLite. Execute com: npm test
// Cada teste usa um banco novo em memória, com os dados iniciais.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { criarApp } from "../src/app.js";
import { abrirBanco } from "../src/banco/conexao.js";
import { criarRepositorios } from "../src/repositorio/index.js";
import { ErroPersistencia } from "../src/erros.js";

// Datas distantes deixam o status previsível em qualquer dia.
const campanhaValida = {
  nome: "Campanha Verão",
  anuncianteId: 3,
  descricao: "Promoção de sorvetes.",
  inicio: "2020-01-01",
  fim: "2099-12-31",
  estabelecimentoId: 3
};

const anuncianteValido = {
  nome: "Sorveteria Gelato",
  telefone: "(62) 98888-7777",
  email: "contato@gelato.example"
};

// Sobe a API em uma porta livre, com um banco próprio para o teste.
async function iniciarApi(t, caminho = ":memory:") {
  const db = abrirBanco(caminho);
  const servidor = await new Promise(resolve => {
    const s = criarApp(criarRepositorios(db)).listen(0, () => resolve(s));
  });
  const base = "http://127.0.0.1:" + servidor.address().port;
  t.after(async () => {
    await new Promise(resolve => servidor.close(resolve));
    try { db.close(); } catch { /* já fechado pelo teste */ }
  });

  async function chamar(metodo, caminhoUrl, corpo, cabecalhos = {}) {
    const opcoes = { method: metodo, headers: { ...cabecalhos } };
    if (corpo !== undefined) {
      opcoes.body = typeof corpo === "string" ? corpo : JSON.stringify(corpo);
      if (!opcoes.headers["Content-Type"]) opcoes.headers["Content-Type"] = "application/json";
    }
    const resposta = await fetch(base + caminhoUrl, opcoes);
    const texto = await resposta.text();
    return { status: resposta.status, headers: resposta.headers, corpo: texto ? JSON.parse(texto) : null };
  }
  return { db, chamar };
}

async function pastaTemporaria(t) {
  const pasta = await mkdtemp(join(tmpdir(), "indoorview-banco-"));
  t.after(() => rm(pasta, { recursive: true, force: true }));
  return pasta;
}

// ---------- Dados iniciais e relacionamentos ----------

test("GET /api/campanhas lista as campanhas iniciais com anunciante e estabelecimento", async t => {
  const { chamar } = await iniciarApi(t);
  const r = await chamar("GET", "/api/campanhas");
  assert.equal(r.status, 200);
  assert.match(r.headers.get("content-type"), /application\/json/);
  assert.equal(r.corpo.length, 3);
  assert.deepEqual(
    { id: r.corpo[0].id, anuncianteId: r.corpo[0].anuncianteId, anuncianteNome: r.corpo[0].anuncianteNome,
      estabelecimentoId: r.corpo[0].estabelecimentoId, estabelecimentoNome: r.corpo[0].estabelecimentoNome },
    { id: 1, anuncianteId: 1, anuncianteNome: "Academia Fit", estabelecimentoId: 1, estabelecimentoNome: "Academia Power Fit" }
  );
  assert.ok(r.corpo.every(item => ["ativa", "futura", "encerrada"].includes(item.status)));
});

test("GET /api/estabelecimentos lista e consulta estabelecimentos", async t => {
  const { chamar } = await iniciarApi(t);
  const lista = await chamar("GET", "/api/estabelecimentos");
  assert.equal(lista.status, 200);
  assert.equal(lista.corpo.length, 3);
  assert.ok(lista.corpo.every(item => item.totalCampanhas === 1));

  const um = await chamar("GET", "/api/estabelecimentos/2");
  assert.equal(um.status, 200);
  assert.equal(um.corpo.nome, "Mercado Central");

  assert.equal((await chamar("GET", "/api/estabelecimentos/99")).status, 404);
  assert.equal((await chamar("GET", "/api/estabelecimentos/abc")).corpo.erro.codigo, "ID_INVALIDO");
  assert.equal((await chamar("POST", "/api/estabelecimentos", {})).status, 405);
});

// ---------- CRUD de anunciantes ----------

test("CRUD completo de anunciantes", async t => {
  const { chamar } = await iniciarApi(t);

  const criado = await chamar("POST", "/api/anunciantes", anuncianteValido);
  assert.equal(criado.status, 201);
  assert.equal(criado.corpo.id, 4);
  assert.equal(criado.headers.get("location"), "/api/anunciantes/4");
  assert.equal(criado.corpo.totalCampanhas, 0);
  assert.ok(criado.corpo.criadoEm);

  const consultado = await chamar("GET", "/api/anunciantes/4");
  assert.equal(consultado.status, 200);
  assert.equal(consultado.corpo.email, "contato@gelato.example");

  const substituido = await chamar("PUT", "/api/anunciantes/4", { nome: "Gelato Sorvetes" });
  assert.equal(substituido.status, 200);
  assert.equal(substituido.corpo.nome, "Gelato Sorvetes");
  assert.equal(substituido.corpo.email, "", "PUT sem e-mail deixa o campo vazio");

  const alterado = await chamar("PATCH", "/api/anunciantes/4", { email: "novo@gelato.example" });
  assert.equal(alterado.status, 200);
  assert.equal(alterado.corpo.nome, "Gelato Sorvetes");
  assert.equal(alterado.corpo.email, "novo@gelato.example");

  const busca = await chamar("GET", "/api/anunciantes?busca=GELATO");
  assert.deepEqual(busca.corpo.map(item => item.id), [4]);

  assert.equal((await chamar("DELETE", "/api/anunciantes/4")).status, 204);
  assert.equal((await chamar("GET", "/api/anunciantes/4")).status, 404);
  assert.equal((await chamar("DELETE", "/api/anunciantes/4")).status, 404);
});

test("anunciante: validações e nome duplicado", async t => {
  const { chamar } = await iniciarApi(t);

  const invalido = await chamar("POST", "/api/anunciantes", { nome: "AB", telefone: "123", email: "sem-arroba" });
  assert.equal(invalido.status, 422);
  assert.deepEqual(invalido.corpo.erro.detalhes.map(d => d.campo).sort(), ["email", "nome", "telefone"]);

  // O banco tem UNIQUE COLLATE NOCASE no nome: maiúsculas/minúsculas não contam.
  const duplicado = await chamar("POST", "/api/anunciantes", { nome: "loja tech" });
  assert.equal(duplicado.status, 409);
  assert.equal(duplicado.corpo.erro.codigo, "CONFLITO");

  const renomeado = await chamar("PATCH", "/api/anunciantes/1", { nome: "Restaurante Sabor" });
  assert.equal(renomeado.status, 409);

  const vazio = await chamar("PATCH", "/api/anunciantes/1", {});
  assert.equal(vazio.status, 422);
});

test("relacionamento: campanhas do anunciante e exclusão protegida", async t => {
  const { chamar } = await iniciarApi(t);

  const doAnunciante = await chamar("GET", "/api/anunciantes/3/campanhas");
  assert.equal(doAnunciante.status, 200);
  assert.deepEqual(doAnunciante.corpo.map(item => item.id), [3]);
  assert.equal((await chamar("GET", "/api/anunciantes/99/campanhas")).status, 404);

  // ON DELETE RESTRICT: o anunciante 3 ainda tem campanha.
  const recusado = await chamar("DELETE", "/api/anunciantes/3");
  assert.equal(recusado.status, 409);
  assert.equal(recusado.corpo.erro.codigo, "VINCULO");
  assert.equal((await chamar("GET", "/api/anunciantes/3")).status, 200, "o anunciante não foi apagado");

  assert.equal((await chamar("DELETE", "/api/campanhas/3")).status, 204);
  assert.equal((await chamar("DELETE", "/api/anunciantes/3")).status, 204);
});

// ---------- CRUD de campanhas ----------

test("POST cria campanha com 201, Location, nomes relacionados e status", async t => {
  const { chamar } = await iniciarApi(t);
  const r = await chamar("POST", "/api/campanhas", { ...campanhaValida, nome: "  Campanha Verão  " });
  assert.equal(r.status, 201);
  assert.equal(r.corpo.id, 4);
  assert.equal(r.headers.get("location"), "/api/campanhas/4");
  assert.equal(r.corpo.nome, "Campanha Verão");
  assert.equal(r.corpo.anuncianteNome, "Loja Tech");
  assert.equal(r.corpo.estabelecimentoNome, "Shopping Centro");
  assert.equal(r.corpo.status, "ativa");

  const anunciante = await chamar("GET", "/api/anunciantes/3");
  assert.equal(anunciante.corpo.totalCampanhas, 2);
});

test("POST valida campos e referências", async t => {
  const { chamar } = await iniciarApi(t);

  const vazio = await chamar("POST", "/api/campanhas", {});
  assert.equal(vazio.status, 422);
  assert.deepEqual(vazio.corpo.erro.detalhes.map(d => d.campo).sort(),
    ["anuncianteId", "estabelecimentoId", "fim", "inicio", "nome"]);

  const periodo = await chamar("POST", "/api/campanhas", { ...campanhaValida, inicio: "2026-10-10", fim: "2026-10-01" });
  assert.equal(periodo.status, 422);
  assert.equal(periodo.corpo.erro.detalhes[0].campo, "fim");

  const inexistentes = await chamar("POST", "/api/campanhas", { ...campanhaValida, anuncianteId: 99, estabelecimentoId: 98 });
  assert.equal(inexistentes.status, 422);
  assert.deepEqual(inexistentes.corpo.erro.detalhes.map(d => d.campo), ["anuncianteId", "estabelecimentoId"]);

  const tipos = await chamar("POST", "/api/campanhas", { ...campanhaValida, anuncianteId: "abc", nome: 10 });
  assert.equal(tipos.status, 422);

  const antigo = await chamar("POST", "/api/campanhas", { ...campanhaValida, anunciante: "Loja Tech" });
  assert.equal(antigo.status, 422);
  assert.match(antigo.corpo.erro.detalhes[0].mensagem, /anuncianteId/);

  const comId = await chamar("POST", "/api/campanhas", { ...campanhaValida, id: 50 });
  assert.equal(comId.status, 422);

  assert.equal((await chamar("GET", "/api/campanhas")).corpo.length, 3, "nada foi gravado");
});

test("PUT, PATCH e DELETE de campanhas", async t => {
  const { chamar } = await iniciarApi(t);

  const put = await chamar("PUT", "/api/campanhas/2", { ...campanhaValida, id: 2, anuncianteId: 2, status: "ignorado" });
  assert.equal(put.status, 200);
  assert.equal(put.corpo.nome, "Campanha Verão");
  assert.equal(put.corpo.anuncianteNome, "Restaurante Sabor");
  assert.equal(put.corpo.status, "ativa");

  const outroId = await chamar("PUT", "/api/campanhas/2", { ...campanhaValida, id: 3 });
  assert.equal(outroId.status, 422);

  const patch = await chamar("PATCH", "/api/campanhas/2", { estabelecimentoId: 1, fim: "2099-01-01" });
  assert.equal(patch.status, 200);
  assert.equal(patch.corpo.nome, "Campanha Verão");
  assert.equal(patch.corpo.estabelecimentoNome, "Academia Power Fit");

  const patchInvalido = await chamar("PATCH", "/api/campanhas/2", { inicio: "2100-01-01" });
  assert.equal(patchInvalido.status, 422);

  assert.equal((await chamar("PATCH", "/api/campanhas/99", { nome: "Teste" })).status, 404);
  assert.equal((await chamar("DELETE", "/api/campanhas/2")).status, 204);
  assert.equal((await chamar("GET", "/api/campanhas/2")).status, 404);
  assert.equal((await chamar("DELETE", "/api/campanhas/2")).status, 404);
});

test("GET filtra por status, busca, anunciante e estabelecimento", async t => {
  const { chamar } = await iniciarApi(t);
  await chamar("POST", "/api/campanhas", campanhaValida);

  const ativas = await chamar("GET", "/api/campanhas?status=ativa");
  assert.ok(ativas.corpo.some(item => item.id === 4));
  assert.ok(ativas.corpo.every(item => item.status === "ativa"));

  const busca = await chamar("GET", "/api/campanhas?busca=VERAO");
  assert.deepEqual(busca.corpo.map(item => item.id), [4]);

  const porAnunciante = await chamar("GET", "/api/campanhas?anuncianteId=3");
  assert.deepEqual(porAnunciante.corpo.map(item => item.id), [3, 4]);

  const porLocal = await chamar("GET", "/api/campanhas?estabelecimentoId=1");
  assert.deepEqual(porLocal.corpo.map(item => item.id), [1]);

  const invalidos = await chamar("GET", "/api/campanhas?status=pausada&anuncianteId=x");
  assert.equal(invalidos.status, 400);
  assert.equal(invalidos.corpo.erro.detalhes.length, 2);
});

test("erros de requisição seguem o mesmo formato", async t => {
  const { chamar } = await iniciarApi(t);

  const json = await chamar("POST", "/api/campanhas", "{ nome: ");
  assert.equal(json.status, 400);
  assert.equal(json.corpo.erro.codigo, "JSON_INVALIDO");

  assert.equal((await chamar("POST", "/api/campanhas")).corpo.erro.codigo, "CORPO_AUSENTE");
  assert.equal((await chamar("POST", "/api/campanhas", "[]")).corpo.erro.codigo, "CORPO_INVALIDO");
  assert.equal((await chamar("POST", "/api/campanhas", "nome=x", { "Content-Type": "text/plain" })).status, 415);
  assert.equal((await chamar("POST", "/api/campanhas", { nome: "x".repeat(20000) })).status, 413);
  assert.equal((await chamar("GET", "/api/campanhas/abc")).status, 400);

  const metodo = await chamar("DELETE", "/api/campanhas");
  assert.equal(metodo.status, 405);
  assert.match(metodo.headers.get("allow"), /POST/);

  const rota = await chamar("GET", "/api/nao-existe");
  assert.equal(rota.status, 404);
  assert.deepEqual(Object.keys(rota.corpo.erro), ["codigo", "mensagem", "detalhes"]);
});

// ---------- Persistência e erros do banco ----------

test("os dados continuam gravados depois de reiniciar a aplicação", async t => {
  const pasta = await pastaTemporaria(t);
  const arquivo = join(pasta, "indoorview.db");

  // Primeira execução: cria o banco e grava novos registros.
  let db = abrirBanco(arquivo);
  let repos = criarRepositorios(db);
  const anunciante = await repos.anunciantes.criar({ nome: "Padaria Pão Quente", telefone: "", email: "" });
  await repos.campanhas.criar({ ...campanhaValida, anuncianteId: anunciante.id });
  await repos.campanhas.excluir(1);
  db.close();

  // Segunda execução: abre o mesmo arquivo.
  db = abrirBanco(arquivo);
  repos = criarRepositorios(db);
  const campanhas = await repos.campanhas.listar();
  assert.deepEqual(campanhas.map(item => item.id), [2, 3, 4]);
  assert.equal(campanhas[2].anuncianteNome, "Padaria Pão Quente");
  assert.equal((await repos.anunciantes.listar()).length, 4, "dados iniciais não são inseridos de novo");
  db.close();
});

test("o banco também recusa dados inválidos (CHECK e chave estrangeira)", async t => {
  const db = abrirBanco(":memory:");
  t.after(() => db.close());
  const repos = criarRepositorios(db);

  await assert.rejects(repos.campanhas.criar({ ...campanhaValida, inicio: "2026-10-10", fim: "2026-10-01" }),
    erro => erro instanceof ErroPersistencia && erro.tipo === "restricao");
  await assert.rejects(repos.campanhas.criar({ ...campanhaValida, anuncianteId: 99 }),
    erro => erro instanceof ErroPersistencia && erro.tipo === "referencia");
  await assert.rejects(repos.anunciantes.excluir(1),
    erro => erro instanceof ErroPersistencia && erro.tipo === "vinculo");
});

test("arquivo de banco danificado gera erro sem ser sobrescrito", async t => {
  const pasta = await pastaTemporaria(t);
  const arquivo = join(pasta, "indoorview.db");
  const conteudo = "isto não é um banco de dados SQLite ".repeat(200);
  await writeFile(arquivo, conteudo, "utf8");

  assert.throws(() => abrirBanco(arquivo),
    erro => erro instanceof ErroPersistencia && erro.tipo === "corrompido");
  assert.equal(await readFile(arquivo, "utf8"), conteudo);
});

test("falha do banco durante a requisição retorna 500 no formato padrão", async t => {
  const { db, chamar } = await iniciarApi(t);
  const erroOriginal = console.error;
  console.error = () => {};
  t.after(() => { console.error = erroOriginal; });

  db.close(); // simula o banco indisponível
  const r = await chamar("GET", "/api/campanhas");
  assert.equal(r.status, 500);
  assert.equal(r.corpo.erro.codigo, "ERRO_BANCO");
});

// Teste de ponta a ponta: API real + banco SQLite temporário + interface compilada no Microsoft Edge.
// Percorre a jornada consultar → visualizar → criar → editar → excluir e grava as evidências
// em docs/evidencias/etapa-08/.
//
// Requisitos: Microsoft Edge instalado e a interface compilada (npm run build).
// Execute dentro da pasta web: npm run test:e2e
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const pastaEvidencias = join(raiz, "docs/evidencias/etapa-08");
const PORTA = 3100;
const BASE = "http://localhost:" + PORTA;

if (!existsSync(join(raiz, "web/dist/index.html"))) {
  console.error("Compile a interface antes: npm run build");
  process.exit(1);
}

function dataLocal(deslocamentoDias) {
  const d = new Date();
  d.setDate(d.getDate() + deslocamentoDias);
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}

async function esperarApi() {
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(BASE + "/api")).ok) return;
    } catch { /* ainda iniciando */ }
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error("A API não iniciou.");
}

const pastaBanco = mkdtempSync(join(tmpdir(), "indoorview-e2e-"));
const servidor = spawn(process.execPath, ["--disable-warning=ExperimentalWarning", join(raiz, "api/src/server.js")], {
  env: { ...process.env, PORT: String(PORTA), BANCO_ARQUIVO: join(pastaBanco, "e2e.db") },
  stdio: ["ignore", "ignore", "inherit"]
});

mkdirSync(pastaEvidencias, { recursive: true });
let navegador;
const errosConsole = [];
let passo = 0;

async function capturar(pagina, nome, opcoes = {}) {
  await pagina.screenshot({ path: join(pastaEvidencias, nome + ".png"), fullPage: true, ...opcoes });
  console.log("  ✔ " + ++passo + ". " + nome);
}

try {
  await esperarApi();
  navegador = await chromium.launch({ channel: "msedge", headless: true });
  const contexto = await navegador.newContext({ viewport: { width: 1440, height: 900 }, locale: "pt-BR", reducedMotion: "reduce" });
  const pagina = await contexto.newPage();
  pagina.on("console", msg => { if (msg.type() === "error") errosConsole.push(msg.text()); });
  pagina.on("pageerror", erro => errosConsole.push(erro.message));

  console.log("Jornada no Microsoft Edge (" + BASE + "):");

  // Início
  await pagina.goto(BASE + "/");
  await pagina.getByRole("heading", { name: "Campanhas recentes" }).waitFor();
  await pagina.getByRole("heading", { name: "Campanhas ativas" }).waitFor();
  await capturar(pagina, "01-inicio");

  // 1. Consultar
  await pagina.getByRole("link", { name: "Campanhas", exact: true }).click();
  await pagina.getByText("3 campanhas encontradas.").waitFor();
  await capturar(pagina, "02-consultar-lista");

  await pagina.getByLabel("Pesquisar", { exact: true }).fill("loja");
  await pagina.getByText("1 campanha encontrada.").waitFor();
  await capturar(pagina, "03-consultar-filtro");
  await pagina.getByRole("button", { name: "Limpar filtros" }).click();

  // 2. Visualizar
  await pagina.getByRole("link", { name: "Ver detalhes de Campanha Restaurante Sabor" }).click();
  await pagina.getByRole("heading", { name: "Campanha Restaurante Sabor" }).waitFor();
  await capturar(pagina, "04-visualizar-detalhes");

  // 3. Criar (primeiro com erros de validação)
  await pagina.getByRole("link", { name: "Nova Campanha" }).click();
  await pagina.getByLabel("Nome da campanha").waitFor();
  await pagina.getByLabel("Nome da campanha").fill("AB");
  await pagina.getByLabel("Data de início").fill(dataLocal(10));
  await pagina.getByLabel("Data de término").fill(dataLocal(1));
  await pagina.getByRole("button", { name: "Criar campanha" }).click();
  await pagina.getByText("O término não pode ser anterior ao início.").waitFor();
  await capturar(pagina, "05-criar-validacao");

  await pagina.getByLabel("Nome da campanha").fill("Campanha Verão");
  await pagina.getByLabel("Anunciante").selectOption({ label: "Loja Tech" });
  await pagina.getByLabel("Descrição").fill("Promoção de fim de ano.");
  await pagina.getByLabel("Data de início").fill(dataLocal(-1));
  await pagina.getByLabel("Data de término").fill(dataLocal(60));
  await pagina.getByLabel("Estabelecimento").selectOption({ label: "Shopping Centro" });
  await capturar(pagina, "06-criar-formulario");
  await pagina.getByRole("button", { name: "Criar campanha" }).click();
  await pagina.getByRole("heading", { name: "Campanha Verão" }).waitFor();
  await pagina.getByText("Campanha \"Campanha Verão\" criada.").waitFor();
  assert.match(pagina.url(), /\/campanhas\/4$/);
  await capturar(pagina, "07-criar-sucesso");

  // 4. Editar
  await pagina.getByRole("link", { name: "Editar" }).click();
  await pagina.getByLabel("Nome da campanha").waitFor();
  assert.equal(await pagina.getByLabel("Nome da campanha").inputValue(), "Campanha Verão");
  await pagina.getByLabel("Nome da campanha").fill("Campanha Verão 2027");
  await pagina.getByLabel("Estabelecimento").selectOption({ label: "Mercado Central" });
  await capturar(pagina, "08-editar-formulario");
  await pagina.getByRole("button", { name: "Salvar alterações" }).click();
  await pagina.getByRole("heading", { name: "Campanha Verão 2027" }).waitFor();
  await pagina.getByText("Mercado Central").waitFor();
  await capturar(pagina, "09-editar-sucesso");

  // 5. Excluir
  await pagina.getByRole("button", { name: "Excluir" }).click();
  await pagina.getByRole("dialog", { name: "Excluir campanha?" }).waitFor();
  await capturar(pagina, "10-excluir-confirmacao", { fullPage: false });
  await pagina.getByRole("dialog").getByRole("button", { name: "Excluir" }).click();
  await pagina.getByText("3 campanhas encontradas.").waitFor();
  assert.equal(await pagina.getByRole("heading", { name: "Campanha Verão 2027" }).count(), 0);
  await capturar(pagina, "11-excluir-sucesso");

  // Os dados vêm do banco: a API confirma a exclusão.
  assert.equal((await (await fetch(BASE + "/api/campanhas")).json()).length, 3);
  assert.equal((await fetch(BASE + "/api/campanhas/4")).status, 404);

  // Anunciantes: exclusão recusada pela API (409) por causa das campanhas vinculadas.
  await pagina.waitForFunction(() => !document.querySelector(".notificacoes .mensagem"), null, { timeout: 7000 });
  await pagina.getByRole("link", { name: "Anunciantes" }).click();
  await pagina.getByRole("heading", { name: "Loja Tech" }).waitFor();
  await capturar(pagina, "12-anunciantes");
  await pagina.getByRole("button", { name: "Excluir Loja Tech" }).click();
  await pagina.getByRole("dialog").getByRole("button", { name: "Excluir" }).click();
  await pagina.getByText(/possui campanhas vinculadas/).waitFor();
  await capturar(pagina, "13-anunciante-erro-vinculo");

  // Estado de carregamento (resposta atrasada) e erro de comunicação (API inacessível).
  await pagina.route("**/api/campanhas", async rota => {
    await new Promise(r => setTimeout(r, 1500));
    await rota.continue().catch(() => { /* requisição cancelada pela navegação seguinte */ });
  });
  await pagina.goto(BASE + "/campanhas");
  await pagina.getByText("Carregando campanhas...").waitFor();
  await capturar(pagina, "14-carregando");
  await pagina.unroute("**/api/campanhas");

  await pagina.route("**/api/campanhas", rota => rota.abort("connectionrefused"));
  await pagina.goto(BASE + "/campanhas");
  await pagina.getByRole("alert").waitFor();
  await capturar(pagina, "15-erro-conexao");
  await pagina.unroute("**/api/campanhas");
  await pagina.getByRole("button", { name: "Tentar novamente" }).click();
  await pagina.getByText("3 campanhas encontradas.").waitFor();

  // Responsividade: nenhuma página pode ter rolagem horizontal no celular (390 × 844) nem no tablet (768 × 1024).
  const paginas = [
    ["/", "Visão geral"],
    ["/campanhas", "Campanhas cadastradas"],
    ["/campanhas/1", "Campanha Academia Fit"],
    ["/campanhas/nova", "Nova campanha"],
    ["/campanhas/1/editar", "Editar campanha"],
    ["/anunciantes", "Anunciantes"]
  ];
  async function semRolagemHorizontal(largura, altura, nomeAparelho) {
    await pagina.setViewportSize({ width: largura, height: altura });
    for (const [caminho, titulo] of paginas) {
      await pagina.goto(BASE + caminho);
      await pagina.getByRole("heading", { name: titulo, exact: true }).waitFor();
      await pagina.getByText(/^Carregando/).first().waitFor({ state: "detached" }).catch(() => {});
      const excede = await pagina.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      assert.equal(excede, false, "rolagem horizontal em " + caminho + " no " + nomeAparelho);
    }
  }

  await semRolagemHorizontal(390, 844, "celular");
  await pagina.goto(BASE + "/campanhas/1");
  await pagina.getByRole("heading", { name: "Campanha Academia Fit" }).waitFor();
  await capturar(pagina, "16-celular-detalhes");

  await semRolagemHorizontal(768, 1024, "tablet");
  await pagina.goto(BASE + "/campanhas");
  await pagina.getByText("3 campanhas encontradas.").waitFor();
  await capturar(pagina, "17-tablet-lista");
  await pagina.goto(BASE + "/campanhas/nova");
  await pagina.getByLabel("Nome da campanha").waitFor();
  await capturar(pagina, "18-tablet-formulario");
  console.log("  ✔ seis páginas sem rolagem horizontal no celular e no tablet");

  // As falhas simuladas geram mensagens de rede no console; qualquer outro erro reprova o teste.
  const inesperados = errosConsole.filter(texto => !/Failed to load resource|ERR_CONNECTION_REFUSED/.test(texto));
  assert.deepEqual(inesperados, [], "erros no console do navegador");
  console.log("Jornada concluída sem erros. Evidências em docs/evidencias/etapa-08/");
} catch (erro) {
  console.error("FALHOU:", erro.message);
  process.exitCode = 1;
} finally {
  await navegador?.close();
  servidor.kill();
  await new Promise(r => setTimeout(r, 300));
  rmSync(pastaBanco, { recursive: true, force: true });
}

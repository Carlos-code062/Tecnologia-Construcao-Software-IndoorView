// Testes da interface React com uma API falsa em memória.
// Execute com: npm test (dentro da pasta web)
import { describe, expect, test, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { App } from "../App.jsx";
import { criarApiFalsa } from "./apiFalsa.js";
import { redutor, estadoInicial } from "../estado/DadosContext.jsx";
import { validarCampanha, validarAnunciante, calcularStatus, formatarData } from "../dominio/regras.js";

function abrir(endereco = "/campanhas") {
  const api = criarApiFalsa();
  vi.stubGlobal("fetch", vi.fn(api.fetch));
  const usuario = userEvent.setup();
  render(
    <MemoryRouter initialEntries={[endereco]}>
      <App />
    </MemoryRouter>
  );
  return { api, usuario };
}

async function preencherCampanha(usuario, { nome, anunciante, inicio, fim, estabelecimento }) {
  if (nome !== undefined) {
    await usuario.clear(screen.getByLabelText("Nome da campanha"));
    await usuario.type(screen.getByLabelText("Nome da campanha"), nome);
  }
  if (anunciante) await usuario.selectOptions(screen.getByLabelText("Anunciante"), anunciante);
  if (inicio) {
    await usuario.clear(screen.getByLabelText("Data de início"));
    await usuario.type(screen.getByLabelText("Data de início"), inicio);
  }
  if (fim) {
    await usuario.clear(screen.getByLabelText("Data de término"));
    await usuario.type(screen.getByLabelText("Data de término"), fim);
  }
  if (estabelecimento) await usuario.selectOptions(screen.getByLabelText("Estabelecimento"), estabelecimento);
}

describe("jornada completa: consultar → visualizar → criar → editar → excluir", () => {
  test("percorre a jornada usando a API e atualiza a interface após cada operação", async () => {
    const { api, usuario } = abrir("/campanhas");

    // Consultar: carregamento e depois a lista vinda da API.
    expect(screen.getByText("Carregando campanhas...")).toBeInTheDocument();
    expect(await screen.findByText("2 campanhas encontradas.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Campanha Loja Tech" })).toBeInTheDocument();

    // Visualizar: abre os detalhes (GET /api/campanhas/2).
    await usuario.click(screen.getByRole("link", { name: "Ver detalhes de Campanha Loja Tech" }));
    expect(await screen.findByRole("heading", { name: "Campanha Loja Tech" })).toBeInTheDocument();
    expect(screen.getByText("Shopping Centro")).toBeInTheDocument();
    expect(api.chamadas).toContainEqual(expect.objectContaining({ metodo: "GET", caminho: "/api/campanhas/2" }));

    // Criar: formulário → POST → detalhes da nova campanha.
    await usuario.click(screen.getByRole("link", { name: "Nova Campanha" }));
    await screen.findByLabelText("Nome da campanha");
    await preencherCampanha(usuario, {
      nome: "Campanha Verão", anunciante: "Loja Tech", inicio: "2026-12-01", fim: "2027-02-28", estabelecimento: "Mercado Central"
    });
    await usuario.click(screen.getByRole("button", { name: "Criar campanha" }));
    expect(await screen.findByRole("heading", { name: "Campanha Verão" })).toBeInTheDocument();
    expect(screen.getByText("Campanha \"Campanha Verão\" criada.")).toBeInTheDocument();
    expect(api.chamadas).toContainEqual(expect.objectContaining({
      metodo: "POST", caminho: "/api/campanhas",
      corpo: { nome: "Campanha Verão", anuncianteId: 2, descricao: "", inicio: "2026-12-01", fim: "2027-02-28", estabelecimentoId: 2 }
    }));

    // Editar: o formulário vem preenchido; PUT; volta aos detalhes com o novo nome.
    await usuario.click(screen.getByRole("link", { name: "Editar" }));
    expect(await screen.findByLabelText("Nome da campanha")).toHaveValue("Campanha Verão");
    await preencherCampanha(usuario, { nome: "Campanha Verão 2027" });
    await usuario.click(screen.getByRole("button", { name: "Salvar alterações" }));
    expect(await screen.findByRole("heading", { name: "Campanha Verão 2027" })).toBeInTheDocument();
    expect(api.chamadas).toContainEqual(expect.objectContaining({ metodo: "PUT", caminho: "/api/campanhas/3" }));

    // A lista (estado global) já mostra o nome novo, sem recarregar.
    await usuario.click(screen.getByRole("link", { name: "Voltar" }));
    expect(await screen.findByText("3 campanhas encontradas.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Campanha Verão 2027" })).toBeInTheDocument();

    // Excluir: confirmação → DELETE → volta para a lista sem o item.
    await usuario.click(screen.getByRole("link", { name: "Ver detalhes de Campanha Verão 2027" }));
    await usuario.click(await screen.findByRole("button", { name: "Excluir" }));
    const janela = screen.getByRole("dialog", { name: "Excluir campanha?" });
    await usuario.click(within(janela).getByRole("button", { name: "Excluir" }));
    expect(await screen.findByText("2 campanhas encontradas.")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Campanha Verão 2027" })).not.toBeInTheDocument();
    expect(api.chamadas).toContainEqual(expect.objectContaining({ metodo: "DELETE", caminho: "/api/campanhas/3" }));
    expect(api.dados().campanhas).toHaveLength(2);
  });
});

describe("formulários e erros", () => {
  test("valida no navegador antes de enviar e não chama a API", async () => {
    const { api, usuario } = abrir("/campanhas/nova");
    await screen.findByLabelText("Nome da campanha");
    await preencherCampanha(usuario, { nome: "AB", inicio: "2026-12-10", fim: "2026-12-01" });
    await usuario.click(screen.getByRole("button", { name: "Criar campanha" }));

    expect(screen.getByText("O nome deve ter entre 3 e 80 caracteres.")).toBeInTheDocument();
    expect(screen.getByText("Selecione o anunciante.")).toBeInTheDocument();
    expect(screen.getByText("O término não pode ser anterior ao início.")).toBeInTheDocument();
    expect(screen.getByLabelText("Nome da campanha")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Nome da campanha")).toHaveFocus();
    expect(api.chamadas.some(c => c.metodo === "POST")).toBe(false);
  });

  test("mostra nos campos os erros 422 devolvidos pela API", async () => {
    const { api, usuario } = abrir("/campanhas/nova");
    await screen.findByLabelText("Nome da campanha");
    await preencherCampanha(usuario, {
      nome: "Campanha Teste", anunciante: "Loja Tech", inicio: "2026-12-01", fim: "2026-12-31", estabelecimento: "Shopping Centro"
    });
    // O anunciante foi excluído por outra pessoa depois que a página abriu.
    api.dados().anunciantes.splice(1, 1);
    await usuario.click(screen.getByRole("button", { name: "Criar campanha" }));

    expect(await screen.findByText("Não existe anunciante com id 2.")).toBeInTheDocument();
    expect(screen.getByText("Existem campos inválidos.")).toBeInTheDocument();
    expect(screen.getByLabelText("Nome da campanha")).toHaveValue("Campanha Teste");
  });

  test("falha de conexão mostra erro e permite tentar novamente", async () => {
    const api = criarApiFalsa();
    api.falhas["GET /api/campanhas"] = 1;
    vi.stubGlobal("fetch", vi.fn(api.fetch));
    const usuario = userEvent.setup();
    render(<MemoryRouter initialEntries={["/campanhas"]}><App /></MemoryRouter>);

    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível conectar à API");
    await usuario.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByText("2 campanhas encontradas.")).toBeInTheDocument();
  });

  test("campanha inexistente mostra 404 da API", async () => {
    abrir("/campanhas/999");
    expect(await screen.findByRole("alert")).toHaveTextContent("Campanha com id 999 não encontrada.");
    expect(screen.queryByRole("button", { name: "Tentar novamente" })).not.toBeInTheDocument();
  });

  test("filtros da listagem (pesquisa sem acento e status)", async () => {
    const { usuario } = abrir("/campanhas");
    await screen.findByText("2 campanhas encontradas.");
    await usuario.type(screen.getByLabelText("Pesquisar"), "ACADEMIA");
    expect(screen.getByText("1 campanha encontrada.")).toBeInTheDocument();
    await usuario.selectOptions(screen.getByLabelText("Status"), "ativa");
    expect(screen.getByText("Nenhuma campanha corresponde aos filtros. Ajuste a pesquisa ou clique em Limpar filtros.")).toBeInTheDocument();
    await usuario.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(screen.getByText("2 campanhas encontradas.")).toBeInTheDocument();
  });
});

describe("anunciantes", () => {
  test("cadastra, edita e mostra o erro 409 ao excluir anunciante com campanhas", async () => {
    const { usuario } = abrir("/anunciantes");
    await screen.findByRole("heading", { name: "Academia Fit" });

    // Criar.
    await usuario.type(screen.getByLabelText("Nome do anunciante"), "Sorveteria Gelato");
    await usuario.type(screen.getByLabelText(/Telefone/), "(62) 98888-7777");
    await usuario.click(screen.getByRole("button", { name: "Cadastrar anunciante" }));
    expect(await screen.findByRole("heading", { name: "Sorveteria Gelato" })).toBeInTheDocument();
    expect(screen.getByLabelText("Nome do anunciante")).toHaveValue("");

    // Editar: o mesmo formulário é preenchido com os dados do anunciante.
    await usuario.click(screen.getByRole("button", { name: "Editar Sorveteria Gelato" }));
    expect(screen.getByLabelText("Nome do anunciante")).toHaveValue("Sorveteria Gelato");
    await usuario.clear(screen.getByLabelText("Nome do anunciante"));
    await usuario.type(screen.getByLabelText("Nome do anunciante"), "Gelato Sorvetes");
    await usuario.click(screen.getByRole("button", { name: "Salvar alterações" }));
    expect(await screen.findByRole("heading", { name: "Gelato Sorvetes" })).toBeInTheDocument();

    // Nome repetido: 409 da API aparece no formulário.
    await usuario.type(screen.getByLabelText("Nome do anunciante"), "loja tech");
    await usuario.click(screen.getByRole("button", { name: "Cadastrar anunciante" }));
    expect(await screen.findByText("Já existe um anunciante com esse nome.")).toBeInTheDocument();

    // Excluir anunciante com campanha: a API recusa (409) e a mensagem aparece.
    await usuario.click(screen.getByRole("button", { name: "Excluir Loja Tech" }));
    await usuario.click(within(screen.getByRole("dialog", { name: "Excluir anunciante?" })).getByRole("button", { name: "Excluir" }));
    expect(await screen.findByText(/possui campanhas vinculadas/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Loja Tech" })).toBeInTheDocument();

    // Excluir anunciante sem campanhas.
    await usuario.click(screen.getByRole("button", { name: "Excluir Gelato Sorvetes" }));
    await usuario.click(within(screen.getByRole("dialog", { name: "Excluir anunciante?" })).getByRole("button", { name: "Excluir" }));
    expect(await screen.findByText("Anunciante \"Gelato Sorvetes\" excluído.")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Gelato Sorvetes" })).not.toBeInTheDocument();
  });
});

describe("regras e estado (funções puras)", () => {
  test("redutor do estado global", () => {
    let estado = redutor(estadoInicial, { tipo: "carregado", recurso: "campanhas", lista: [{ id: 1, nome: "A" }] });
    estado = redutor(estado, { tipo: "adicionado", recurso: "campanhas", item: { id: 2, nome: "B" } });
    estado = redutor(estado, { tipo: "substituido", recurso: "campanhas", item: { id: 1, nome: "A2" } });
    estado = redutor(estado, { tipo: "removido", recurso: "campanhas", id: 2 });
    expect(estado.campanhas).toEqual({ lista: [{ id: 1, nome: "A2" }], situacao: "pronto", erro: null });
    expect(estado.anunciantes).toBe(estadoInicial.anunciantes);
  });

  test("validações e formatação", () => {
    expect(validarCampanha({ nome: "Ok campanha", anuncianteId: "1", inicio: "2026-01-01", fim: "2026-01-01", estabelecimentoId: "1" })).toEqual({});
    expect(Object.keys(validarAnunciante({ nome: "Xy", telefone: "12", email: "a@" })).sort()).toEqual(["email", "nome", "telefone"]);
    expect(calcularStatus("2026-12-01", "2026-12-31", "2026-12-07")).toBe("ativa");
    expect(calcularStatus("2026-12-08", "2026-12-31", "2026-12-07")).toBe("futura");
    expect(calcularStatus("2026-11-01", "2026-12-06", "2026-12-07")).toBe("encerrada");
    expect(formatarData("2026-12-07")).toBe("07/12/2026");
  });
});

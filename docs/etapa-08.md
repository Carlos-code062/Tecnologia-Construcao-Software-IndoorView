# Etapa 08 — Aplicação com framework front-end

Nesta etapa a interface do IndoorView foi refeita com **React**, na pasta `web/`. Ela consome a API própria das Etapas 06 e 07 (Express + SQLite) e oferece a jornada completa de campanhas, **consultar → visualizar → criar → editar → excluir**, além do cadastro completo de anunciantes. A interface antiga em HTML, CSS e JavaScript puro (`src/`) continua no repositório como registro das Etapas 02 a 05.

## 1. Tecnologias e justificativa

| Tecnologia | Uso |
| --- | --- |
| **React 19** | Biblioteca de componentes e estado da interface |
| **React Router 8** | Rotas da aplicação (`/campanhas`, `/campanhas/:id`, `/campanhas/:id/editar`...) |
| **Vite 8** | Servidor de desenvolvimento e compilação para produção |
| **Vitest + Testing Library** | Testes automatizados dos componentes |
| **Playwright (playwright-core) + Microsoft Edge** | Teste de ponta a ponta no navegador real, que também gera as evidências |

Motivos da escolha do React:

- **É JavaScript.** As etapas anteriores já usavam JavaScript com módulos ES, e a API é em Node.js. O projeto continua com uma única linguagem do servidor à interface.
- **Componentes são funções.** Cada parte da tela é uma função que recebe dados (*props*) e devolve o que deve aparecer. A tela é redesenhada automaticamente quando o estado muda, sem `createElement`, `replaceChildren` ou `innerHTML` manuais como na Etapa 04.
- **Biblioteca pequena e flexível.** O estado global foi feito com recursos do próprio React (Context + useReducer), sem bibliotecas extras como Redux.
- **Ampla documentação e uso no mercado.**

## 2. Como executar

Requer **Node.js 22.22 ou superior** (testado com Node.js 26.14).

### Opção A — tudo em um endereço (recomendada para avaliar)

```bash
cd web
npm install
npm run build        # gera web/dist

cd ../api
npm install
npm start            # API + interface em http://localhost:3000
```

Depois de compilada, a interface é servida pela própria API (`api/src/server.js`). Abra `http://localhost:3000`. Se a pasta `web/dist` não existir, a API funciona sozinha, como na Etapa 07.

### Opção B — modo de desenvolvimento (recarrega ao salvar)

Em dois terminais:

```bash
cd api && npm start          # API em http://localhost:3000
cd web && npm run dev        # interface em http://localhost:5173
```

O Vite repassa as chamadas a `/api` para a porta 3000 (`proxy` em `web/vite.config.js`), então não é preciso configurar endereços nem CORS.

### Testes

```bash
cd web
npm test             # testes dos componentes (Vitest)
npm run build
npm run test:e2e     # jornada completa no Microsoft Edge com a API real
```

O teste de ponta a ponta inicia a API em outra porta (3100) com um **banco temporário**, então não altera os seus dados em `api/dados/indoorview.db`.

## 3. Como o React organiza componentes e estado

### Componentes

No React, a interface é uma **árvore de componentes**. Um componente é uma função JavaScript que recebe *props* (dados vindos do componente pai) e retorna JSX, uma sintaxe parecida com HTML que descreve a tela. Componentes podem usar outros componentes, como tags:

```jsx
export function CartaoCampanha({ campanha }) {
  return (
    <article className="cartao">
      <EtiquetaStatus status={campanha.status} />
      <h3>{campanha.nome}</h3>
      ...
    </article>
  );
}
```

O React compara a nova descrição com a anterior e altera no DOM apenas o que mudou.

Árvore do IndoorView:

```text
<BrowserRouter>                       main.jsx — rotas pela URL do navegador
└── <App>                             App.jsx
    └── <NotificacoesProvider>        avisos de sucesso/erro (Context)
        └── <DadosProvider>           estado global com os dados da API (Context + useReducer)
            └── <Routes>
                └── <Layout>          cabeçalho, menu, <Outlet/> e rodapé
                    ├── <Inicio>                 /
                    ├── <Campanhas>              /campanhas
                    │   ├── <FiltrosCampanhas>
                    │   └── <CartaoCampanha> (um por campanha)
                    ├── <DetalheCampanha>        /campanhas/:id
                    │   └── <ConfirmarExclusao>
                    ├── <NovaCampanha>           /campanhas/nova
                    │   └── <FormularioCampanha>
                    ├── <EditarCampanha>         /campanhas/:id/editar
                    │   └── <FormularioCampanha>
                    └── <Anunciantes>            /anunciantes
                        ├── <FormularioAnunciante>
                        └── <ConfirmarExclusao>
```

### Estado

**Estado** é um dado que, quando muda, faz o React redesenhar os componentes que o usam. O projeto usa quatro níveis:

| Nível | Recurso do React | Exemplos no projeto |
| --- | --- | --- |
| **Local** (de um componente) | `useState` | Valores e erros do formulário (`useFormulario`), janela de confirmação aberta, campanha em edição na página de anunciantes |
| **Global** (compartilhado) | `createContext` + `useReducer` | Listas de campanhas, anunciantes e estabelecimentos (`estado/DadosContext.jsx`); avisos (`estado/NotificacoesContext.jsx`) |
| **Na URL** | `useSearchParams`, `useParams` (React Router) | Filtros da listagem (`/campanhas?status=ativa&anuncianteId=3`) e id da campanha (`/campanhas/4`) |
| **Derivado** (calculado, não guardado) | `useMemo` | Lista filtrada, indicadores da página inicial, prévia do status no formulário |

**Como funciona o estado global** (`web/src/estado/DadosContext.jsx`):

1. `useReducer(redutor, estadoInicial)` guarda `{ campanhas, anunciantes, estabelecimentos }`. Cada um tem `lista`, `situacao` (`ocioso`, `carregando`, `pronto` ou `erro`) e `erro`.
2. O estado só muda por **ações** enviadas ao **redutor**: `carregando`, `carregado`, `falhou`, `adicionado`, `substituido` e `removido`. O redutor é uma função pura, testada isoladamente.
3. O `DadosProvider` envolve a aplicação e oferece, pelo Context, o estado e as operações (`criarCampanha`, `atualizarCampanha`, `excluirCampanha`, `criarAnunciante`...).
4. Qualquer componente usa `const { campanhas, excluirCampanha } = useDados()`, sem receber props por vários níveis.
5. Cada operação chama a API e, **somente se der certo**, envia a ação ao redutor. Assim, todas as telas que mostram aquele dado são atualizadas imediatamente, sem recarregar a página nem consultar a lista de novo.

```jsx
async excluirCampanha(id) {
  await api.campanhas.excluir(id);                                 // DELETE /api/campanhas/:id
  despachar({ tipo: "removido", recurso: "campanhas", id });        // atualiza a interface
  totais();                                                         // recalcula totais de anunciantes
}
```

### Comunicação entre componentes

| Direção | Como | Exemplo |
| --- | --- | --- |
| Pai → filho | *props* | `Campanhas` passa cada campanha para `<CartaoCampanha campanha={c} />` |
| Filho → pai | *callbacks* (funções passadas como props) | `FiltrosCampanhas` chama `onAlterar(novosFiltros)`; `ConfirmarExclusao` chama `onConfirmar` ou `onCancelar`; `FormularioCampanha` chama `onEnviar(dados)` |
| Entre componentes distantes | Context | `DetalheCampanha` exclui pelo `useDados()` e a `Campanhas`, outra página, já recebe a lista sem o item |
| Entre páginas | URL e Context | Após criar, `NovaCampanha` navega para `/campanhas/4`; o aviso "Campanha criada" vem do `NotificacoesContext` e continua visível na outra página |

## 4. Componentização e reutilização

| Componente | Arquivo | Onde é reutilizado |
| --- | --- | --- |
| `FormularioCampanha` | `componentes/FormularioCampanha.jsx` | Criação (`NovaCampanha`) e edição (`EditarCampanha`). Muda apenas o valor inicial, o texto do botão e o que fazer ao enviar |
| `FormularioAnunciante` | `componentes/FormularioAnunciante.jsx` | Cadastro e edição de anunciantes |
| `useFormulario` (hook) | `componentes/useFormulario.js` | Lógica comum dos dois formulários: valores, validação, erros da API e envio |
| `Campo` | `componentes/Campo.jsx` | Todos os campos dos formulários e dos filtros (rótulo, controle e erro ligados para acessibilidade) |
| `CartaoCampanha` | `componentes/CartaoCampanha.jsx` | Listagem e "Campanhas recentes" da página inicial |
| `EtiquetaStatus` | `componentes/EtiquetaStatus.jsx` | Cartões, detalhes e prévia do status no formulário |
| `ConfirmarExclusao` | `componentes/ConfirmarExclusao.jsx` | Exclusão de campanhas e de anunciantes |
| `Carregando`, `MensagemErro`, `ListaVazia`, `ConteudoDaLista` | `componentes/Estados.jsx` | Todas as páginas |
| `useCampanha` (hook) | `paginas/useCampanha.js` | Páginas de detalhes e de edição |
| `Layout` | `componentes/Layout.jsx` | Estrutura de todas as páginas |

## 5. Consumo da API própria

Nenhum componente usa `fetch` diretamente. Todas as chamadas passam por `web/src/servicos/api.js`, que oferece `api.campanhas`, `api.anunciantes` e `api.estabelecimentos` com os métodos `listar`, `buscar`, `criar`, `atualizar` e `excluir`.

| Tela / ação | Requisição |
| --- | --- |
| Abrir a aplicação | `GET /api/campanhas`, `GET /api/anunciantes`, `GET /api/estabelecimentos` |
| Ver detalhes / abrir edição | `GET /api/campanhas/:id` |
| Criar campanha | `POST /api/campanhas` |
| Salvar edição | `PUT /api/campanhas/:id` |
| Excluir campanha | `DELETE /api/campanhas/:id` |
| Cadastrar / editar / excluir anunciante | `POST`, `PUT`, `DELETE /api/anunciantes(/:id)` |
| Atualizar totais após um CRUD | `GET /api/anunciantes` e `GET /api/estabelecimentos` (sem aviso de carregamento) |

O módulo também:

- envia e recebe JSON;
- cancela a requisição depois de 8 segundos (`AbortController`);
- transforma qualquer falha em um `ErroApi` com `status`, `codigo`, `mensagem` e `detalhes`, no mesmo formato da API;
- diferencia falta de conexão (`SEM_CONEXAO`), tempo esgotado (`TEMPO_ESGOTADO`) e erros HTTP (404, 409, 422, 500...).

## 6. Carregamento, erros e formulários

**Carregamento**

- Listas: "Carregando campanhas...", "Carregando anunciantes..." e "Carregando indicadores...", conforme `situacao` no estado global.
- Detalhes e edição: "Carregando campanha..." enquanto consulta `GET /api/campanhas/:id`.
- Envio: o botão muda para "Salvando..." ou "Excluindo..." e os campos ficam desabilitados. Isso impede envio duplicado, e o formulário recebe `aria-busy`.

**Erros**

| Situação | O que a interface faz |
| --- | --- |
| API desligada ou sem rede | Mensagem "Não foi possível conectar à API..." com botão **Tentar novamente** |
| Campanha inexistente (404) | Mensagem da API e link para voltar à lista |
| Validação recusada pela API (422) | Cada erro aparece abaixo do campo correspondente, sem apagar o que foi digitado |
| Nome de anunciante repetido (409 `CONFLITO`) | Mensagem no formulário |
| Excluir anunciante com campanhas (409 `VINCULO`) | Mensagem da API acima da lista; o anunciante continua |
| Falha ao excluir campanha | Mensagem na página; a campanha continua na lista |

**Formulários**

- Validação no navegador, com as mesmas regras da API (`dominio/regras.js`), antes de enviar. Os erros aparecem por campo, com `aria-invalid` e `aria-describedby`, e o foco vai para o primeiro campo inválido.
- A API valida de novo. Se ela recusar, os `detalhes` do 422 aparecem nos campos.
- Os selects de anunciante e de estabelecimento são preenchidos com os dados do banco.
- O formulário de campanha mostra uma prévia do status (Ativa, Futura ou Encerrada) conforme as datas.
- Depois de criar ou editar, o usuário vai para os detalhes da campanha e vê um aviso de sucesso.

**Atualização da interface após o CRUD**

- Criar: a campanha entra na lista do estado global, e a página inicial e a listagem já a mostram.
- Editar: a campanha é substituída na lista. Ao editar um anunciante, a lista de campanhas é consultada de novo para atualizar o nome do anunciante nos cartões.
- Excluir: a campanha sai da lista, e o usuário volta para a listagem já sem ela.
- Depois de qualquer CRUD de campanha, os totais de campanhas por anunciante e por estabelecimento são atualizados.

## 7. Jornada completa (evidências)

Capturas geradas pelo teste de ponta a ponta (`npm run test:e2e`) no Microsoft Edge, em 07/12/2026, com a API real e banco SQLite temporário. Desktop em 1440 × 900 (página inteira); a imagem 16 está em 390 × 844 (celular) e as imagens 17 e 18 em 768 × 1024 (tablet). Arquivos em `docs/evidencias/etapa-08/`.

| Passo | Imagem | O que demonstra |
| --- | --- | --- |
| — | [01 — Início](evidencias/etapa-08/01-inicio.png) | Indicadores calculados com os dados da API |
| **Consultar** | [02 — Lista](evidencias/etapa-08/02-consultar-lista.png) | Campanhas vindas do banco, com status, anunciante e local |
| | [03 — Filtro](evidencias/etapa-08/03-consultar-filtro.png) | Pesquisa "loja" filtra a lista sem nova requisição |
| **Visualizar** | [04 — Detalhes](evidencias/etapa-08/04-visualizar-detalhes.png) | `GET /api/campanhas/2` |
| **Criar** | [05 — Validação](evidencias/etapa-08/05-criar-validacao.png) | Erros por campo e foco no primeiro campo inválido |
| | [06 — Formulário](evidencias/etapa-08/06-criar-formulario.png) | Formulário preenchido, com prévia do status |
| | [07 — Criada](evidencias/etapa-08/07-criar-sucesso.png) | `POST` concluído: detalhes da nova campanha (id 4) e aviso |
| **Editar** | [08 — Formulário](evidencias/etapa-08/08-editar-formulario.png) | Mesmo formulário, preenchido com os dados atuais |
| | [09 — Editada](evidencias/etapa-08/09-editar-sucesso.png) | `PUT` concluído: novo nome e novo estabelecimento |
| **Excluir** | [10 — Confirmação](evidencias/etapa-08/10-excluir-confirmacao.png) | Janela de confirmação |
| | [11 — Excluída](evidencias/etapa-08/11-excluir-sucesso.png) | `DELETE` concluído: lista atualizada, sem a campanha |
| Anunciantes | [12 — Lista e formulário](evidencias/etapa-08/12-anunciantes.png) | CRUD de anunciantes na mesma página |
| | [13 — Erro de vínculo](evidencias/etapa-08/13-anunciante-erro-vinculo.png) | API recusa (409) excluir anunciante com campanhas |
| Estados | [14 — Carregando](evidencias/etapa-08/14-carregando.png) | Resposta da API atrasada de propósito |
| | [15 — Erro de conexão](evidencias/etapa-08/15-erro-conexao.png) | API inacessível, com botão Tentar novamente |
| Responsivo | [16 — Celular](evidencias/etapa-08/16-celular-detalhes.png) | Detalhes em 390 × 844 |
| | [17 — Tablet, lista](evidencias/etapa-08/17-tablet-lista.png) | Listagem em 768 × 1024, com os três status (encerrada, ativa e futura) |
| | [18 — Tablet, formulário](evidencias/etapa-08/18-tablet-formulario.png) | Formulário de nova campanha em 768 × 1024 |

Além das capturas, o teste confere pela própria API que a campanha excluída não existe mais (`GET /api/campanhas/4` → 404). Também confere que as seis páginas (início, lista, detalhes, nova, edição e anunciantes) não têm rolagem horizontal no celular (390 × 844) nem no tablet (768 × 1024), e que não houve erro de JavaScript no console do navegador.

### Roteiro para demonstrar manualmente

1. `npm run banco:resetar` e `npm start` na pasta `api` (com `web/dist` compilado). Abra `http://localhost:3000`.
2. **Consultar:** menu Campanhas. Teste a pesquisa e os filtros, e depois Limpar filtros.
3. **Visualizar:** Ver detalhes em uma campanha.
4. **Criar:** Nova Campanha. Envie vazio para ver as validações, depois preencha e clique em Criar campanha.
5. **Editar:** nos detalhes da nova campanha, clique em Editar, altere o nome e salve.
6. **Excluir:** clique em Excluir e confirme. A lista volta sem a campanha.
7. **Erro:** pare a API (Ctrl+C) e clique em Atualizar lista. Aparece o erro de conexão. Inicie a API de novo e clique em Tentar novamente.

## 8. Testes automatizados

**Componentes** — `web/src/testes/app.test.jsx` (Vitest + Testing Library, em jsdom). Usa uma API falsa em memória (`testes/apiFalsa.js`) com as mesmas rotas, códigos e formato de erro da API real. Resultado: **9 testes, 9 aprovados**:

- jornada completa consultar → visualizar → criar → editar → excluir, conferindo as requisições enviadas e a atualização da lista;
- validação no navegador sem chamar a API;
- erros 422 da API exibidos nos campos;
- falha de conexão e "Tentar novamente";
- campanha inexistente (404);
- pesquisa sem acento e filtro de status;
- CRUD de anunciantes com 409 de nome repetido e 409 de vínculo;
- redutor do estado global e regras de validação.

**Ponta a ponta** — `web/testes-e2e/jornada.mjs` (playwright-core + Microsoft Edge instalado). Os 18 passos da seção 7 e a verificação de responsividade foram aprovados, com a API real e banco SQLite temporário.

Os 14 testes da API (`cd api && npm test`) continuam aprovados.

## 9. Matriz de atendimento

| Requisito do enunciado | Como foi atendido | Onde verificar |
| --- | --- | --- |
| Framework ou biblioteca moderna | React 19 + React Router 8, com Vite | `web/package.json` |
| Componentização | 12 componentes reutilizáveis, 6 páginas e 4 hooks próprios (`useFormulario`, `useCampanha`, `useDados`, `useNotificacoes`) | Seção 3; `web/src/componentes/`, `web/src/paginas/` |
| Reutilização de componentes | Mesmo formulário para criar e editar; cartão, campo, confirmação e estados usados em várias telas | Seção 4 |
| Comunicação entre componentes | Props, callbacks (`onEnviar`, `onAlterar`, `onConfirmar`), Context e URL | Seção 3 |
| Gerenciamento de estado | `useState` local; Context + `useReducer` global; estado na URL; `useMemo` | Seção 3; `estado/DadosContext.jsx` |
| Consumo da API própria | Módulo `servicos/api.js` com GET, POST, PUT e DELETE | Seção 5 |
| Estados de carregamento | Mensagens por lista e por página; botões "Salvando..." e "Excluindo..." | Seção 6; imagem 14 |
| Tratamento de erros | Conexão, tempo limite, 404, 409, 422 e 500, com repetição | Seção 6; imagens 13 e 15 |
| Formulários | Campanha e anunciante, com validação no navegador e na API | Seção 6; imagem 05 |
| Atualização da interface após CRUD | Redutor atualiza a lista após cada operação, sem recarregar | Seção 6; imagens 07, 09 e 11 |
| Explicar como o framework organiza componentes e estado | Árvore de componentes, níveis de estado, redutor e Context | Seção 3 |
| Jornada consultar → visualizar → criar → editar → excluir com a API | Fluxo de campanhas, testado em jsdom e no Edge | Seção 7; testes |

## 10. Limitações

- A interface antiga (`src/`) continua publicada no GitHub Pages, com o serviço simulado da Etapa 05. A interface React precisa da API em execução, então é executada localmente (seção 2): uma página no GitHub Pages não alcança uma API rodando no computador do usuário.
- Não há autenticação: qualquer pessoa com acesso à interface pode alterar os dados.
- As datas das campanhas de exemplo (`api/dados/dados-iniciais.json`) foram ajustadas nesta etapa para mostrar os três status: Academia Fit encerrada, Restaurante Sabor ativa até 30/06/2027 e Loja Tech futura (julho de 2027). Depois dessas datas, os status mudam sozinhos, pois são calculados pela data do dia.
- Estabelecimentos são apenas consultados (cadastro previsto para uma etapa futura, como registrado na Etapa 07).
- Se duas pessoas editarem a mesma campanha ao mesmo tempo, vale a última gravação. "Atualizar lista" consulta a API novamente para ver alterações feitas em outro navegador.

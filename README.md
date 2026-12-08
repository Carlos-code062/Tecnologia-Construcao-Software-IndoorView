# IndoorView

Sistema Web para gerenciamento de campanhas de mídia indoor.

## Objetivo

O IndoorView tem como objetivo facilitar o controle de anúncios exibidos em televisões instaladas em diferentes estabelecimentos.

O sistema permitirá gerenciar:

- anunciantes;
- campanhas;
- estabelecimentos;
- telas;
- períodos de exibição.

## Funcionalidades previstas

- Cadastro de anunciantes.
- Cadastro de estabelecimentos.
- Cadastro de telas.
- Criação de campanhas.
- Associação de campanhas às telas.
- Definição de início e término das campanhas.
- Consulta de campanhas futuras, ativas e encerradas.
- Pesquisa de campanhas.

## Tecnologias

Cliente:

- **React 19** com React Router e Vite (interface final, Etapa 08, pasta `web/`)
- HTML, CSS e JavaScript com módulos ES (interface das Etapas 02 a 05, pasta `src/`)

Servidor (implementado na Etapa 06, pasta `api/`):

- Node.js
- Express.js

Persistência:

- Banco de dados relacional **SQLite** (módulo `node:sqlite` do Node.js), implementado na Etapa 07, com as tabelas `anunciantes`, `estabelecimentos` e `campanhas`.
- Etapa 06: arquivo JSON gerenciado pela API (substituído pelo banco na Etapa 07).

## Etapa atual

Etapa 08 — Aplicação com framework front-end

A pasta `web/` contém a interface final em **React**, que consome a API própria. Ela tem a jornada completa de campanhas (consultar → visualizar → criar → editar → excluir), o cadastro de anunciantes, filtros, estados de carregamento e tratamento de erros. Os detalhes, a explicação de como o React organiza componentes e estado, e as evidências estão em [docs/etapa-08.md](docs/etapa-08.md).

### Executar a aplicação completa

Requer [Node.js](https://nodejs.org/) 22.22 ou superior.

```bash
cd web
npm install
npm run build

cd ../api
npm install
npm start
```

Abra `http://localhost:3000`: a API também serve a interface React compilada. Para desenvolver com recarga automática, use `npm start` na pasta `api` e `npm run dev` na pasta `web` (endereço `http://localhost:5173`).

Testes da interface: `npm test` e `npm run test:e2e` (este usa o Microsoft Edge), dentro da pasta `web`.

## API e banco de dados (Etapas 06 e 07)

A pasta `api/` contém o servidor em Node.js/Express. Os dados ficam em um banco SQLite (`api/dados/indoorview.db`), criado automaticamente na primeira execução, e continuam gravados quando a API é reiniciada. Cada campanha pertence a um anunciante e é exibida em um estabelecimento (chaves estrangeiras).

| Método | Rota | Operação |
| --- | --- | --- |
| GET | `/api/anunciantes` | Consulta (filtro `?busca=`) |
| GET | `/api/anunciantes/:id` | Consulta individual |
| GET | `/api/anunciantes/:id/campanhas` | Campanhas do anunciante |
| POST | `/api/anunciantes` | Criação |
| PUT / PATCH | `/api/anunciantes/:id` | Alteração completa / parcial |
| DELETE | `/api/anunciantes/:id` | Exclusão (recusada se houver campanhas) |
| GET | `/api/estabelecimentos` e `/api/estabelecimentos/:id` | Consulta |
| GET | `/api/campanhas` | Consulta (filtros `?status=`, `?busca=`, `?anuncianteId=`, `?estabelecimentoId=`) |
| GET | `/api/campanhas/:id` | Consulta individual |
| POST | `/api/campanhas` | Criação |
| PUT / PATCH | `/api/campanhas/:id` | Alteração completa / parcial |
| DELETE | `/api/campanhas/:id` | Exclusão |

A API usa JSON, valida as entradas, trata os erros do banco (nome repetido, vínculo entre registros, banco indisponível) e informa os erros sempre no mesmo formato. O modelo do banco, as entidades, os relacionamentos, as instruções de criação e os exemplos de CRUD estão em [docs/etapa-07.md](docs/etapa-07.md).

### Executar só a API

Requer [Node.js](https://nodejs.org/) 22.13 ou superior.

```bash
cd api
npm install
npm run banco:criar   # opcional: a API também cria o banco ao iniciar
npm start
```

A API fica disponível em `http://localhost:3000/api/campanhas`. Testes automatizados: `npm test`, dentro da pasta `api`. Para recriar o banco com os dados iniciais: `npm run banco:resetar`.

A coleção do Postman está em `api/postman/IndoorView-API.postman_collection.json` e também pode ser importada no Insomnia.

### Interface antiga (Etapas 02 a 05)

Para executar a interface anterior, em HTML, CSS e JavaScript puro, abra a pasta no VS Code e use **Open with Live Server** em `src/index.html`. Use sempre o mesmo endereço e a mesma porta para acessar seus dados.

Alternativa com Python instalado: execute `python -m http.server 8000 --directory src` na raiz do projeto e acesse `http://localhost:8000/index.html`.

A interface também está publicada no GitHub Pages. Ela mantém as funcionalidades das Etapas 04 e 05: cadastro validado, edição, pesquisa e filtro, modal de detalhes, resumo dinâmico e comunicação assíncrona com o serviço simulado, que grava no navegador. A interface que usa a API é a de React (pasta `web/`). Execute por HTTP/HTTPS (Live Server ou GitHub Pages), não abrindo o HTML diretamente por `file://`.

As tags anteriores preservam suas respectivas entregas.

## Documentação

- Etapa 01: [Proposta](docs/proposta.md)
- Etapa 02: [HTML semântico](docs/etapa-02.md)
- Etapa 03: [Interface responsiva](docs/etapa-03.md)
- Etapa 04: [Interatividade, testes e evidências](docs/etapa-04.md)
- Etapa 05: [Modularização, serviço assíncrono e demonstração](docs/etapa-05.md)
- Etapa 06: [API REST, endpoints e exemplos](docs/etapa-06.md)
- Etapa 07: [Banco de dados, modelo e exemplos de CRUD](docs/etapa-07.md)
- Etapa 08: [Interface em React, componentes, estado e jornada completa](docs/etapa-08.md)
